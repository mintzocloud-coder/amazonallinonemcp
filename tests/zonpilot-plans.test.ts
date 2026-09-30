import { describe, expect, it } from 'vitest';
import { mkdtemp, rm } from 'node:fs/promises';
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
});
