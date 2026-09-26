import { describe, expect, it } from 'vitest';
import { join } from 'node:path';
import { createAdsRuntimeForSession } from '../src/ads/runtime.js';
import type { AdsSession } from '../src/ads/context.js';

function session(sellerId: string): AdsSession {
  return {
    sellerId,
    refreshToken: 'refresh-token',
    region: 'na',
    profiles: [],
    linkedAt: new Date().toISOString()
  };
}

function storePaths(runtime: ReturnType<typeof createAdsRuntimeForSession>) {
  const client = runtime.client as any;
  return {
    audit: (client.audit.store as any).filePath as string,
    idempotency: (client.idempotency.store as any).filePath as string
  };
}

describe('ads runtime seller-scoped stores', () => {
  it('writes audit and idempotency to separate per-seller files', () => {
    // Explicit paths would bypass seller scoping; the namespacing contract
    // applies when they are unset.
    delete process.env.AUDIT_LOG_PATH;
    delete process.env.IDEMPOTENCY_LOG_PATH;
    const app = { clientId: 'client', clientSecret: 'secret' };
    const pathsA = storePaths(createAdsRuntimeForSession(session('SELLER_A'), app));
    const pathsB = storePaths(createAdsRuntimeForSession(session('SELLER_B'), app));

    expect(pathsA.audit).toContain(join('sellers', 'SELLER_A', 'audit.jsonl'));
    expect(pathsA.idempotency).toContain(join('sellers', 'SELLER_A', 'idempotency.jsonl'));
    expect(pathsB.audit).toContain(join('sellers', 'SELLER_B', 'audit.jsonl'));
    expect(pathsB.idempotency).toContain(join('sellers', 'SELLER_B', 'idempotency.jsonl'));

    expect(pathsA.audit).not.toBe(pathsB.audit);
    expect(pathsA.idempotency).not.toBe(pathsB.idempotency);
  });
});
