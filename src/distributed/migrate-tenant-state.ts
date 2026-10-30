/**
 * Transactional, KMS-independent tenant-state import used by the one-time
 * migration CLI and synthetic PostgreSQL integration rehearsals.
 *
 * Callers must validate the legacy snapshots, freeze writes, initialize the
 * schema and supply the KMS-resolved destination encryption envelope.
 */
import type { Pool } from 'pg';
import { AesGcmEnvelope } from '../security/encrypted-store.js';
import { assertMatchingMigratedFamily, assertMatchingMigratedPlan } from './migration-conflicts.js';
import { assertEmptyMigrationTarget } from './migration-preflight.js';
import type { LegacyConnections, LegacyPlans } from './migration-validation.js';
import type { SellerConnectionFamily } from '../auth/seller-connections.js';
import type { ClientPlan } from '../remote/client-plans.js';

export interface TenantMigrationCounts {
  families: number;
  plans: number;
  usageRows: number;
}

export async function migrateTenantState(
  pool: Pool,
  envelope: AesGcmEnvelope,
  connections: LegacyConnections,
  plans: LegacyPlans,
  resume: boolean
): Promise<TenantMigrationCounts> {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    // This serializes concurrent migrations, but cannot replace the required
    // application write freeze. No partially imported records may commit.
    await client.query('SELECT pg_advisory_xact_lock(617932, 20261029)');
    const existing = await client.query<{ count: string }>(
      "SELECT count(*)::text AS count FROM amazon_mcp_kv WHERE namespace='seller.connections'"
    );
    const existingPlans = await client.query<{ count: string }>(
      'SELECT count(*)::text AS count FROM amazon_mcp_client_plans'
    );
    const existingUsage = await client.query<{ count: string }>(
      'SELECT count(*)::text AS count FROM amazon_mcp_client_usage'
    );
    assertEmptyMigrationTarget({
      sellerFamilies: Number(existing.rows[0]?.count),
      clientPlans: Number(existingPlans.rows[0]?.count),
      usageRows: Number(existingUsage.rows[0]?.count)
    }, resume);

    for (const [familyId, family] of Object.entries(connections.families)) {
      const current = await client.query<{ value: string }>(
        "SELECT value FROM amazon_mcp_kv WHERE namespace='seller.connections' AND key=$1 FOR UPDATE",
        [familyId]
      );
      if (current.rows[0]) {
        assertMatchingMigratedFamily(
          envelope.decrypt<SellerConnectionFamily>(current.rows[0].value),
          family,
          familyId
        );
      } else {
        await client.query(
          'INSERT INTO amazon_mcp_kv(namespace,key,value) VALUES($1,$2,$3) ' +
          'ON CONFLICT(namespace,key) DO NOTHING',
          ['seller.connections', familyId, envelope.encrypt(family)]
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

    // Read and decrypt committed candidates while still inside the
    // transaction; never log plaintext refresh tokens or client identifiers.
    for (const [familyId, family] of Object.entries(connections.families)) {
      const row = await client.query<{ value: string }>(
        "SELECT value FROM amazon_mcp_kv WHERE namespace='seller.connections' AND key=$1",
        [familyId]
      );
      if (!row.rows[0] ||
          JSON.stringify(envelope.decrypt<SellerConnectionFamily>(row.rows[0].value)) !==
            JSON.stringify(family)) {
        throw new Error('Connection migration verification failed');
      }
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
    return {
      families: Object.keys(connections.families).length,
      plans: Object.keys(plans.plans).length,
      usageRows: Object.keys(plans.usage).length
    };
  } catch (error) {
    await client.query('ROLLBACK').catch(() => undefined);
    throw error;
  } finally {
    client.release();
  }
}
