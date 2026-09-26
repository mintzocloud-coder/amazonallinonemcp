import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  AmazonClient,
  AmbiguousMutationError,
  DuplicateMutationError,
  MarketplaceScopeError
} from '../src/core/amazon-client.js';
import { MemoryIdempotencyStore } from '../src/core/idempotency.js';
import type { OperationDescriptor } from '../src/core/types.js';

const tokenProvider = {
  async getAccessToken() { return 'token'; },
  clear() {}
};

const readOp: OperationDescriptor = {
  id: 'test.read',
  method: 'GET',
  path: '/test',
  risk: 'read',
  defaultRatePerSecond: 1000,
  defaultBurst: 5
};

const writeOp: OperationDescriptor = {
  id: 'test.create',
  method: 'POST',
  path: '/test/create',
  risk: 'high-risk-write',
  defaultRatePerSecond: 1000,
  defaultBurst: 5
};

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('AmazonClient safety', () => {
  it('rejects marketplaces outside the authenticated seller scope before network access', async () => {
    const fetchMock = vi.fn();
    vi.stubGlobal('fetch', fetchMock);

    const client = new AmazonClient(
      tokenProvider,
      undefined,
      undefined,
      { allowedMarketplaceIds: ['ATVPDKIKX0DER'] }
    );

    await expect(
      client.request(readOp, 'A1F83G8C2ARO7P')
    ).rejects.toBeInstanceOf(MarketplaceScopeError);

    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('does not retry ambiguous high-risk POST writes after a 5xx', async () => {
    const fetchMock = vi.fn().mockResolvedValue(
      new Response(JSON.stringify({ errors: [{ code: 'InternalFailure' }] }), {
        status: 500,
        headers: { 'content-type': 'application/json' }
      })
    );
    vi.stubGlobal('fetch', fetchMock);

    const client = new AmazonClient(tokenProvider);

    await expect(
      client.request(writeOp, 'ATVPDKIKX0DER', { body: { value: 1 }, retries: 4 })
    ).rejects.toBeInstanceOf(AmbiguousMutationError);

    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it('blocks an identical successful mutation inside the persistent idempotency window', async () => {
    const fetchMock = vi.fn().mockResolvedValue(
      new Response(JSON.stringify({ id: 'created-1' }), {
        status: 200,
        headers: { 'content-type': 'application/json' }
      })
    );
    vi.stubGlobal('fetch', fetchMock);

    const client = new AmazonClient(
      tokenProvider,
      undefined,
      undefined,
      undefined,
      {
        store: new MemoryIdempotencyStore(),
        sellerId: 'SELLER1',
        windowMs: 60_000
      }
    );

    await client.request(writeOp, 'ATVPDKIKX0DER', { body: { value: 1 } });

    await expect(
      client.request(writeOp, 'ATVPDKIKX0DER', { body: { value: 1 } })
    ).rejects.toBeInstanceOf(DuplicateMutationError);

    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it('blocks an identical mutation after an ambiguous server failure', async () => {
    const fetchMock = vi.fn().mockResolvedValue(
      new Response(JSON.stringify({ errors: [{ code: 'InternalFailure' }] }), {
        status: 500,
        headers: { 'content-type': 'application/json' }
      })
    );
    vi.stubGlobal('fetch', fetchMock);

    const client = new AmazonClient(
      tokenProvider,
      undefined,
      undefined,
      undefined,
      {
        store: new MemoryIdempotencyStore(),
        sellerId: 'SELLER1',
        windowMs: 60_000
      }
    );

    await expect(
      client.request(writeOp, 'ATVPDKIKX0DER', { body: { value: 2 } })
    ).rejects.toBeInstanceOf(AmbiguousMutationError);

    await expect(
      client.request(writeOp, 'ATVPDKIKX0DER', { body: { value: 2 } })
    ).rejects.toBeInstanceOf(DuplicateMutationError);

    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it('fails closed before a mutation if durable audit evidence cannot be written', async () => {
    const fetchMock = vi.fn();
    vi.stubGlobal('fetch', fetchMock);

    const failingAudit = {
      async append() { throw new Error('disk unavailable'); }
    };

    const client = new AmazonClient(
      tokenProvider,
      undefined,
      { store: failingAudit, sellerId: 'SELLER1' }
    );

    await expect(
      client.request(writeOp, 'ATVPDKIKX0DER', { body: { value: 3 } })
    ).rejects.toThrow(/disk unavailable/);

    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('keeps read availability when the audit sink is temporarily unavailable', async () => {
    const fetchMock = vi.fn().mockResolvedValue(
      new Response(JSON.stringify({ ok: true }), {
        status: 200,
        headers: { 'content-type': 'application/json' }
      })
    );
    vi.stubGlobal('fetch', fetchMock);

    const failingAudit = {
      async append() { throw new Error('disk unavailable'); }
    };

    const client = new AmazonClient(
      tokenProvider,
      undefined,
      { store: failingAudit, sellerId: 'SELLER1' }
    );

    await expect(
      client.request(readOp, 'ATVPDKIKX0DER')
    ).resolves.toEqual({ ok: true });

    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

});
