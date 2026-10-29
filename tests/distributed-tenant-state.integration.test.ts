import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { randomUUID } from 'node:crypto';
import { Pool } from 'pg';
import { AesGcmEnvelope } from '../src/security/encrypted-store.js';
import { initializePostgresSchema } from '../src/distributed/postgres.js';
import {
  PostgresClientPlanStore,
  PostgresSellerConnectionStore
} from '../src/distributed/tenant-state.js';

// Run against a dedicated, disposable PostgreSQL database:
// TEST_POSTGRES_URL=postgres://... npx vitest run tests/distributed-tenant-state.integration.test.ts
// The normal credential-free CI intentionally skips these live DB checks.
const url = process.env.TEST_POSTGRES_URL;
describe.skipIf(!url)('shared tenant state on two PostgreSQL clients', () => {
  let poolA: Pool;
  let poolB: Pool;
  const prefix = 'tenant-test-' + randomUUID();
  const family = prefix + '-family';
  const clientId = prefix + '-client';
  const envelope = new AesGcmEnvelope(Buffer.alloc(32, 42));

  beforeAll(async () => {
    poolA = new Pool({ connectionString: url });
    poolB = new Pool({ connectionString: url });
    await initializePostgresSchema(poolA);
  });

  afterAll(async () => {
    if (poolA) {
      await poolA.query('DELETE FROM amazon_mcp_kv WHERE namespace=$1 AND key LIKE $2',
        ['seller.connections', prefix + '%']);
      await poolA.query('DELETE FROM amazon_mcp_client_usage WHERE client_id=$1', [clientId]);
      await poolA.query('DELETE FROM amazon_mcp_client_plans WHERE client_id=$1', [clientId]);
    }
    await Promise.all([poolA?.end(), poolB?.end()]);
  });

  it('serializes concurrent sellers across replicas and persists after recreation', async () => {
    const a = new PostgresSellerConnectionStore(poolA, envelope);
    const b = new PostgresSellerConnectionStore(poolB, envelope);
    await Promise.all(Array.from({ length: 12 }, (_, i) =>
      (i % 2 ? a : b).upsertConnection(family, {
        sellerId: 'seller-' + i,
        refreshToken: 'sensitive-refresh-' + i,
        marketplaceIds: ['ATVPDKIKX0DER']
      })
    ));
    const reloaded = new PostgresSellerConnectionStore(poolB, envelope);
    const record = await reloaded.getFamily(family);
    expect(record.connections).toHaveLength(12);
    expect(record.connections.filter(c => c.isPrimary)).toHaveLength(1);
    const raw = await poolA.query<{ value: string }>(
      'SELECT value FROM amazon_mcp_kv WHERE namespace=$1 AND key=$2',
      ['seller.connections', family]
    );
    expect(raw.rows[0].value).not.toContain('sensitive-refresh-');

    await b.setPrimary(family, 'seller-7');
    expect((await a.getFamily(family)).connections.find(c => c.isPrimary)?.sellerId)
      .toBe('seller-7');
    await expect(a.setPrimary(family, 'unknown')).rejects.toThrow();
    await a.upsertConnection(family, {
      sellerId: 'seller-7', refreshToken: 'rotated', marketplaceIds: []
    });
    expect((await b.getFamily(family)).connections.find(c => c.sellerId === 'seller-7')
      ?.refreshToken).toBe('rotated');
  });

  it('does not return one family connections to another', async () => {
    const a = new PostgresSellerConnectionStore(poolA, envelope);
    expect((await a.getFamily(prefix + '-other')).connections).toEqual([]);
    expect(await a.findFamiliesBySellerId('seller-7')).toContain(family);
  });

  it('atomically enforces free plan budget across replicas', async () => {
    const a = new PostgresClientPlanStore(poolA);
    const b = new PostgresClientPlanStore(poolB);
    await a.noteRegistration(clientId);
    expect(await b.getPlan(clientId)).toBe('free');
    const results = await Promise.all(Array.from({ length: 60 }, (_, i) =>
      (i % 2 ? a : b).countCall(clientId, 25)
    ));
    expect(results.filter(r => r.allowed)).toHaveLength(25);
    expect(results.filter(r => !r.allowed)).toHaveLength(35);
    expect((await a.countCall(clientId, 25)).allowed).toBe(false);
    await b.setPlan(clientId, 'paid');
    expect(await a.getPlan(clientId)).toBe('paid');
    await a.noteRegistration(clientId);
    expect(await b.getPlan(clientId)).toBe('paid');
  });
});
