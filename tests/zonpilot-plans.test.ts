import { describe, expect, it } from 'vitest';
import { mkdtemp, rm, writeFile, mkdir } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import {
  ClientPlanStore,
  FREE_TIER_DAILY_CALL_LIMIT
} from '../src/remote/client-plans.js';

// ZonPilot plans: free and paid have the SAME features (all tools).
// The only difference is the daily call budget on free clients.

describe('ZonPilot client plans', () => {
  async function freshStore() {
    const dir = await mkdtemp(join(tmpdir(), 'zonpilot-plans-'));
    const store = await ClientPlanStore.open(join(dir, 'plans.json'));
    return { store, dir };
  }

  it('grandfathers unknown clients as paid', async () => {
    const { store, dir } = await freshStore();
    expect(await store.getPlan('legacy-client-id')).toBe('paid');
    await rm(dir, { recursive: true, force: true });
  });

  it('stamps new registrations as free, keeps explicit upgrades', async () => {
    const { store, dir } = await freshStore();
    await store.noteRegistration('new-client');
    expect(await store.getPlan('new-client')).toBe('free');
    await store.setPlan('new-client', 'paid');
    expect(await store.getPlan('new-client')).toBe('paid');
    // noteRegistration must not downgrade an explicit plan
    await store.noteRegistration('new-client');
    expect(await store.getPlan('new-client')).toBe('paid');
    await rm(dir, { recursive: true, force: true });
  });

  it('enforces the free-tier daily call budget', async () => {
    const { store, dir } = await freshStore();
    const limit = 3;
    for (let i = 0; i < limit; i++) {
      const r = await store.countCall('c1', limit);
      expect(r.allowed).toBe(true);
    }
    const blocked = await store.countCall('c1', limit);
    expect(blocked.allowed).toBe(false);
    expect(blocked.remaining).toBe(0);
    // other clients are unaffected
    expect((await store.countCall('c2', limit)).allowed).toBe(true);
    await rm(dir, { recursive: true, force: true });
  });

  it('default daily limit constant is sane', () => {
    expect(FREE_TIER_DAILY_CALL_LIMIT).toBe(50);
  });
  it('fails closed on corrupt or invalid persisted plans instead of grandfathering everyone', async () => {
    const dir = await mkdtemp(join(tmpdir(), 'zonpilot-corrupt-'));
    const path = join(dir, 'plans.json');
    try {
      await writeFile(path, '{broken JSON', 'utf8');
      await expect(ClientPlanStore.open(path)).rejects.toThrow();
      await writeFile(path, JSON.stringify({
        plans: { client: { plan: 'unlimited', updatedAt: new Date().toISOString() } },
        usage: {}
      }));
      await expect(ClientPlanStore.open(path)).rejects.toThrow(/Invalid client plan/);
      await writeFile(path, JSON.stringify({
        plans: {}, usage: { client: { day: '2026-10-29', count: -1 } }
      }));
      await expect(ClientPlanStore.open(path)).rejects.toThrow(/Invalid client plan usage/);
    } finally {
      await rm(dir, { recursive: true, force: true });
    }
  });

  it('rolls back failed persistence and recovers without granting a plan change', async () => {
    const dir = await mkdtemp(join(tmpdir(), 'zonpilot-recover-'));
    const path = join(dir, 'plans.json');
    try {
      const store = await ClientPlanStore.open(path);
      await store.setPlan('client', 'free');
      await rm(path);
      await mkdir(path); // rename of temporary file into a directory must fail
      await expect(store.setPlan('client', 'paid')).rejects.toThrow();
      expect(await store.getPlan('client')).toBe('free');
      expect(store.listClients()[0]?.plan).toBe('free');
      await rm(path, { recursive: true });
      await store.setPlan('client', 'paid');
      expect(await ClientPlanStore.open(path).then(s => s.getPlan('client'))).toBe('paid');
    } finally {
      await rm(dir, { recursive: true, force: true });
    }
  });

  it('serializes concurrent budget reservations and persists the exact limit', async () => {
    const dir = await mkdtemp(join(tmpdir(), 'zonpilot-concurrent-'));
    const path = join(dir, 'plans.json');
    try {
      const store = await ClientPlanStore.open(path);
      await store.noteRegistration('client');
      const outcomes = await Promise.all(
        Array.from({ length: 60 }, () => store.countCall('client', 25))
      );
      expect(outcomes.filter(x => x.allowed)).toHaveLength(25);
      expect(outcomes.filter(x => !x.allowed)).toHaveLength(35);
      const reopened = await ClientPlanStore.open(path);
      expect((await reopened.countCall('client', 25)).allowed).toBe(false);
      expect(await reopened.getPlan('client')).toBe('free');
    } finally {
      await rm(dir, { recursive: true, force: true });
    }
  });

});
