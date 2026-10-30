import { randomUUID } from 'node:crypto';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { Pool } from 'pg';
import { AesGcmEnvelope } from '../src/security/encrypted-store.js';
import { initializePostgresSchema } from '../src/distributed/postgres.js';
import { validateLegacyTenantSnapshots } from '../src/distributed/migration-validation.js';
import { migrateTenantState } from '../src/distributed/migrate-tenant-state.js';
import { PostgresSellerConnectionStore } from '../src/distributed/tenant-state.js';

// Disposable PostgreSQL schema isolates the rehearsal from other CI suites.
// All credentials, seller IDs and refresh tokens below are synthetic.
const url = process.env.TEST_POSTGRES_URL;

function snapshot() {
  return validateLegacyTenantSnapshots(
    {
      families: {
        'family-one': {
          connections: [{
            sellerId: 'synthetic-seller',
            label: 'Synthetic store',
            marketplaceIds: ['ATVPDKIKX0DER'],
            refreshToken: 'synthetic-refresh-secret',
            isPrimary: true,
            connectedAt: 100,
            lastUsedAt: 200
          }]
        }
      }
    },
    {
      plans: {
        'client-one': { plan: 'free', updatedAt: '2026-10-30T01:00:00.000Z' }
      },
      usage: {
        'client-one': { day: '2026-10-30', count: 12 }
      }
    }
  );
}

describe.skipIf(!url)('transactional legacy tenant migration rehearsal', () => {
  let admin: Pool;
  let pool: Pool;
  let schema: string;
  const envelope = new AesGcmEnvelope(Buffer.alloc(32, 39));

  beforeAll(async () => {
    admin = new Pool({ connectionString: url });
    schema = 'mcp_migration_' + randomUUID().replace(/-/g, '');
    await admin.query('CREATE SCHEMA "' + schema + '"');
    pool = new Pool({
      connectionString: url,
      options: '-c search_path=' + schema
    });
    await initializePostgresSchema(pool);
  });

  beforeEach(async () => {
    await pool.query(
      'TRUNCATE amazon_mcp_kv, amazon_mcp_client_plans, amazon_mcp_client_usage'
    );
  });

  afterAll(async () => {
    await pool?.end();
    if (admin && schema) {
      await admin.query('DROP SCHEMA IF EXISTS "' + schema + '" CASCADE');
    }
    await admin?.end();
  });

  it('imports, decrypts and verifies the complete synthetic tenant snapshot', async () => {
    const source = snapshot();
    const result = await migrateTenantState(
      pool, envelope, source.connections, source.plans, false
    );
    expect(result).toEqual({ families: 1, plans: 1, usageRows: 1 });
    const seller = await new PostgresSellerConnectionStore(pool, envelope)
      .getFamily('family-one');
    expect(seller.connections[0]).toMatchObject({
      sellerId: 'synthetic-seller',
      refreshToken: 'synthetic-refresh-secret',
      isPrimary: true
    });
    const raw = await pool.query<{ value: string }>(
      "SELECT value FROM amazon_mcp_kv WHERE namespace='seller.connections'"
    );
    expect(raw.rows[0].value).not.toContain('synthetic-refresh-secret');
    const plan = await pool.query<{ plan: string; updated_at: Date }>(
      "SELECT plan,updated_at FROM amazon_mcp_client_plans WHERE client_id='client-one'"
    );
    expect(plan.rows[0].plan).toBe('free');
    expect(plan.rows[0].updated_at.toISOString()).toBe('2026-10-30T01:00:00.000Z');
    const usage = await pool.query<{ count: number }>(
      "SELECT count FROM amazon_mcp_client_usage WHERE client_id='client-one'"
    );
    expect(usage.rows[0].count).toBe(12);
  });

  it('replays an inspected resume without downgrading a newer usage count', async () => {
    const source = snapshot();
    await migrateTenantState(pool, envelope, source.connections, source.plans, false);
    await pool.query(
      "UPDATE amazon_mcp_client_usage SET count=25 WHERE client_id='client-one'"
    );
    await expect(migrateTenantState(
      pool, envelope, source.connections, source.plans, true
    )).resolves.toEqual({ families: 1, plans: 1, usageRows: 1 });
    const usage = await pool.query<{ count: number }>(
      "SELECT count FROM amazon_mcp_client_usage WHERE client_id='client-one'"
    );
    expect(usage.rows[0].count).toBe(25);
  });

  it('rolls back newly inserted families when a later plan resume conflicts', async () => {
    const source = snapshot();
    await migrateTenantState(pool, envelope, source.connections, source.plans, false);
    const changed = snapshot();
    changed.connections.families['family-two'] = {
      connections: [{
        sellerId: 'another-synthetic-seller',
        label: 'Second synthetic store',
        marketplaceIds: [],
        refreshToken: 'another-synthetic-secret',
        isPrimary: true,
        connectedAt: 100,
        lastUsedAt: 200
      }]
    };
    changed.plans.plans['client-one'].plan = 'paid';
    await expect(migrateTenantState(
      pool, envelope, changed.connections, changed.plans, true
    )).rejects.toThrow(/Migration resume conflict for client plan/);
    const unexpected = await pool.query<{ key: string }>(
      "SELECT key FROM amazon_mcp_kv WHERE namespace='seller.connections' AND key='family-two'"
    );
    expect(unexpected.rows).toHaveLength(0);
    const existing = await pool.query<{ plan: string }>(
      "SELECT plan FROM amazon_mcp_client_plans WHERE client_id='client-one'"
    );
    expect(existing.rows[0].plan).toBe('free');
  });

  it('refuses non-resume import into a usage-only destination', async () => {
    await pool.query(
      "INSERT INTO amazon_mcp_client_usage(client_id,day,count) VALUES('other-client','2026-10-30',9)"
    );
    const source = snapshot();
    await expect(migrateTenantState(
      pool, envelope, source.connections, source.plans, false
    )).rejects.toThrow(/Target tenant state is nonempty/);
    const rows = await pool.query<{ count: number }>(
      "SELECT count FROM amazon_mcp_client_usage WHERE client_id='other-client'"
    );
    expect(rows.rows[0].count).toBe(9);
    const families = await pool.query(
      "SELECT key FROM amazon_mcp_kv WHERE namespace='seller.connections'"
    );
    expect(families.rows).toHaveLength(0);
  });
});
