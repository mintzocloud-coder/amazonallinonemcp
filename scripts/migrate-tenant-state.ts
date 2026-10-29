/**
 * One-time file -> distributed tenant-state migration.
 *
 * Run ONLY during a verified write freeze, against a backed-up legacy state.
 * This script never calls Amazon APIs. It imports exact encrypted connection
 * metadata and client plan/usage snapshots in one PostgreSQL transaction.
 *
 * Required: MIGRATION_WRITE_FROZEN=YES, LEGACY_TOKEN_ENCRYPTION_KEY,
 * POSTGRES_URL, STATE_KMS_KEY_ID. Optional: SELLER_CONNECTIONS_PATH,
 * CLIENT_PLAN_STORE_PATH, STATE_KMS_REGION, MIGRATION_RESUME=YES.
 */
import { readFile } from 'node:fs/promises';
import { Pool } from 'pg';
import { AesGcmEnvelope, decodeEncryptionKey } from '../src/security/encrypted-store.js';
import { resolveKmsStateDataKey } from '../src/security/kms-key.js';
import { initializePostgresSchema } from '../src/distributed/postgres.js';
import { assertMatchingMigratedFamily, assertMatchingMigratedPlan } from '../src/distributed/migration-conflicts.js';
import type { SellerConnectionFamily } from '../src/auth/seller-connections.js';
import type { ClientPlan } from '../src/remote/client-plans.js';

type LegacyConnections = { families: Record<string, SellerConnectionFamily> };
type LegacyPlans = {
  plans: Record<string, { plan: ClientPlan; updatedAt: string }>;
  usage: Record<string, { day: string; count: number }>;
};

function required(name: string): string {
  const value = process.env[name];
  if (!value) throw new Error(`Missing required environment variable: ${name}`);
  return value;
}

function validate(connections: LegacyConnections, plans: LegacyPlans): void {
  if (!connections || typeof connections.families !== 'object' || !connections.families) {
    throw new Error('Invalid legacy connection snapshot');
  }
  for (const [familyId, family] of Object.entries(connections.families)) {
    if (!familyId || !Array.isArray(family.connections)) throw new Error('Invalid family');
    const sellers = new Set<string>();
    for (const connection of family.connections) {
      if (!connection.sellerId || !connection.refreshToken ||
          sellers.has(connection.sellerId)) throw new Error('Invalid/duplicate seller connection');
      sellers.add(connection.sellerId);
    }
    if (family.connections.length &&
        family.connections.filter(c => c.isPrimary).length !== 1) {
      throw new Error('Legacy family has no unique primary seller');
    }
  }
  if (!plans || !plans.plans || !plans.usage) throw new Error('Invalid legacy plan snapshot');
  for (const record of Object.values(plans.plans)) {
    if (record.plan !== 'free' && record.plan !== 'paid' ||
        !Number.isFinite(Date.parse(record.updatedAt))) throw new Error('Invalid plan');
  }
  for (const record of Object.values(plans.usage)) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(record.day) ||
        !Number.isSafeInteger(record.count) || record.count < 0) {
      throw new Error('Invalid usage record');
    }
  }
}

async function main(): Promise<void> {
  if (process.env.MIGRATION_WRITE_FROZEN !== 'YES') {
    throw new Error('Refusing migration without MIGRATION_WRITE_FROZEN=YES');
  }
  const legacyEnvelope = new AesGcmEnvelope(decodeEncryptionKey(
    required('LEGACY_TOKEN_ENCRYPTION_KEY')
  ));
  const connections = legacyEnvelope.decrypt<LegacyConnections>(
    await readFile(process.env.SELLER_CONNECTIONS_PATH || '.data/seller-connections.enc', 'utf8')
  );
  const plans = JSON.parse(await readFile(
    process.env.CLIENT_PLAN_STORE_PATH || '.data/client-plans.json', 'utf8'
  )) as LegacyPlans;
  validate(connections, plans);

  const pool = new Pool({ connectionString: required('POSTGRES_URL') });
  try {
    await pool.query('SELECT 1');
    await initializePostgresSchema(pool);
    const dataKey = await resolveKmsStateDataKey(pool, {
      keyId: required('STATE_KMS_KEY_ID'),
      region: process.env.STATE_KMS_REGION || process.env.AWS_REGION
    });
    const destinationEnvelope = new AesGcmEnvelope(dataKey);
    const client = await pool.connect();
    try {
      await client.query('BEGIN');
      // Migration lock is advisory, not a substitute for stopping application writes.
      await client.query('SELECT pg_advisory_xact_lock(617932, 20261029)');
      const existing = await client.query<{ count: string }>(
        "SELECT count(*)::text AS count FROM amazon_mcp_kv WHERE namespace='seller.connections'"
      );
      const existingPlans = await client.query<{ count: string }>(
        'SELECT count(*)::text AS count FROM amazon_mcp_client_plans'
      );
      if (process.env.MIGRATION_RESUME !== 'YES' &&
          (Number(existing.rows[0]?.count) || Number(existingPlans.rows[0]?.count))) {
        throw new Error('Target tenant state is nonempty; aborting. Inspect before MIGRATION_RESUME=YES.');
      }

      for (const [familyId, family] of Object.entries(connections.families)) {
        const current = await client.query<{ value: string }>(
          "SELECT value FROM amazon_mcp_kv WHERE namespace='seller.connections' AND key=$1 FOR UPDATE",
          [familyId]
        );
        if (current.rows[0]) {
          assertMatchingMigratedFamily(
            destinationEnvelope.decrypt<SellerConnectionFamily>(current.rows[0].value),
            family,
            familyId
          );
        } else {
          // Never clobber a newer token rotation or primary selection on resume.
          await client.query(
            'INSERT INTO amazon_mcp_kv(namespace,key,value) VALUES($1,$2,$3) ' +
            'ON CONFLICT(namespace,key) DO NOTHING',
            ['seller.connections', familyId, destinationEnvelope.encrypt(family)]
          );
        }
      }
      for (const [clientId, record] of Object.entries(plans.plans)) {
        const current = await client.query<{ plan: ClientPlan; updated_at: Date }>(
          'SELECT plan,updated_at FROM amazon_mcp_client_plans WHERE client_id=$1 FOR UPDATE',
          [clientId]
        );
        if (current.rows[0]) {
          assertMatchingMigratedPlan(current.rows[0], record, clientId);
        } else {
          await client.query(
            'INSERT INTO amazon_mcp_client_plans(client_id,plan,updated_at) VALUES($1,$2,$3) ' +
            'ON CONFLICT(client_id) DO NOTHING',
            [clientId, record.plan, record.updatedAt]
          );
        }
      }
      for (const [clientId, record] of Object.entries(plans.usage)) {
        await client.query(
          'INSERT INTO amazon_mcp_client_usage(client_id,day,count) VALUES($1,$2,$3) ' +
          'ON CONFLICT(client_id,day) DO UPDATE SET ' +
          'count=GREATEST(amazon_mcp_client_usage.count,EXCLUDED.count)',
          [clientId, record.day, record.count]
        );
      }

      // Verify exact connection payloads, including refresh tokens, inside
      // the transaction. Never print or log decrypted values.
      for (const [familyId, family] of Object.entries(connections.families)) {
        const row = await client.query<{ value: string }>(
          "SELECT value FROM amazon_mcp_kv WHERE namespace='seller.connections' AND key=$1",
          [familyId]
        );
        if (!row.rows[0] ||
            JSON.stringify(destinationEnvelope.decrypt<SellerConnectionFamily>(row.rows[0].value)) !==
              JSON.stringify(family)) throw new Error('Connection migration verification failed');
      }
      for (const [clientId, record] of Object.entries(plans.plans)) {
        const row = await client.query<{ plan: ClientPlan; updated_at: Date }>(
          'SELECT plan,updated_at FROM amazon_mcp_client_plans WHERE client_id=$1',
          [clientId]
        );
        if (!row.rows[0] || row.rows[0].plan !== record.plan ||
            row.rows[0].updated_at.getTime() !== new Date(record.updatedAt).getTime()) {
          throw new Error('Client plan migration verification failed');
        }
      }
      for (const [clientId, record] of Object.entries(plans.usage)) {
        const row = await client.query<{ count: number }>(
          'SELECT count FROM amazon_mcp_client_usage WHERE client_id=$1 AND day=$2',
          [clientId, record.day]
        );
        if (!row.rows[0] || row.rows[0].count < record.count) {
          throw new Error('Client usage migration verification failed');
        }
      }
      await client.query('COMMIT');
      process.stdout.write(
        `Migrated ${Object.keys(connections.families).length} families, ` +
        `${Object.keys(plans.plans).length} plans, ` +
        `${Object.keys(plans.usage).length} usage records. No secrets displayed.\n`
      );
    } catch (error) {
      await client.query('ROLLBACK').catch(() => undefined);
      throw error;
    } finally {
      client.release();
    }
  } finally {
    await pool.end();
  }
}

main().catch(error => {
  process.stderr.write(`Migration aborted: ${error instanceof Error ? error.message : 'unknown error'}\n`);
  process.exitCode = 1;
});
