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
import { validateLegacyTenantSnapshots } from '../src/distributed/migration-validation.js';
import { migrateTenantState } from '../src/distributed/migrate-tenant-state.js';

function required(name: string): string {
  const value = process.env[name];
  if (!value) throw new Error(`Missing required environment variable: ${name}`);
  return value;
}

async function main(): Promise<void> {
  if (process.env.MIGRATION_WRITE_FROZEN !== 'YES') {
    throw new Error('Refusing migration without MIGRATION_WRITE_FROZEN=YES');
  }
  const legacyEnvelope = new AesGcmEnvelope(decodeEncryptionKey(
    required('LEGACY_TOKEN_ENCRYPTION_KEY')
  ));
  const { connections, plans } = validateLegacyTenantSnapshots(
    legacyEnvelope.decrypt<unknown>(
      await readFile(process.env.SELLER_CONNECTIONS_PATH || '.data/seller-connections.enc', 'utf8')
    ),
    JSON.parse(await readFile(
      process.env.CLIENT_PLAN_STORE_PATH || '.data/client-plans.json', 'utf8'
    )) as unknown
  );

  const pool = new Pool({ connectionString: required('POSTGRES_URL') });
  try {
    await pool.query('SELECT 1');
    await initializePostgresSchema(pool);
    const dataKey = await resolveKmsStateDataKey(pool, {
      keyId: required('STATE_KMS_KEY_ID'),
      region: process.env.STATE_KMS_REGION || process.env.AWS_REGION
    });
    const destinationEnvelope = new AesGcmEnvelope(dataKey);
    const counts = await migrateTenantState(
      pool, destinationEnvelope, connections, plans, process.env.MIGRATION_RESUME === 'YES'
    );
    process.stdout.write(
      `Migrated ${counts.families} families, ${counts.plans} plans, ` +
      `${counts.usageRows} usage records. No secrets displayed.\n`
    );
  } finally {
    await pool.end();
  }
}

main().catch(error => {
  process.stderr.write(`Migration aborted: ${error instanceof Error ? error.message : 'unknown error'}\n`);
  process.exitCode = 1;
});
