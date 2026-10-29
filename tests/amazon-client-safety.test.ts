import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  AmazonClient,
  AmazonHeaderScopeError,
  AmazonHttpError,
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


  it.each(['X-Amz-Access-Token', 'AUTHORIZATION', 'Host'])(
    'rejects custom %s header before sending an SP-API request',
    async (name) => {
      const fetchMock = vi.fn();
      vi.stubGlobal('fetch', fetchMock);
      const client = new AmazonClient(tokenProvider);
      await expect(
        client.request(readOp, 'ATVPDKIKX0DER', {
          headers: { [name]: 'attacker-controlled' }
        })
      ).rejects.toBeInstanceOf(AmazonHeaderScopeError);
      expect(fetchMock).not.toHaveBeenCalled();
    }
  );

  it.each(['PUT', 'DELETE'] as const)(
    'does not retry an ambiguous %s mutation after a 500 response',
    async (method) => {
      const fetchMock = vi.fn().mockResolvedValue(
        new Response('server error', { status: 500 })
      );
      vi.stubGlobal('fetch', fetchMock);
      const client = new AmazonClient(tokenProvider);
      await expect(
        client.request({ ...writeOp, method }, 'ATVPDKIKX0DER', {
          body: { value: 1 }, retries: 4
        })
      ).rejects.toBeInstanceOf(AmbiguousMutationError);
      expect(fetchMock).toHaveBeenCalledTimes(1);
    }
  );

  it.each(['PUT', 'DELETE'] as const)(
    'does not retry a %s mutation after a network failure',
    async (method) => {
      const fetchMock = vi.fn().mockRejectedValue(new Error('connection reset'));
      vi.stubGlobal('fetch', fetchMock);
      const client = new AmazonClient(tokenProvider);
      await expect(
        client.request({ ...writeOp, method }, 'ATVPDKIKX0DER', {
          body: { value: 1 }, retries: 4
        })
      ).rejects.toBeInstanceOf(AmbiguousMutationError);
      expect(fetchMock).toHaveBeenCalledTimes(1);
    }
  );

  it('does not replay a throttled write automatically', async () => {
    const fetchMock = vi.fn().mockResolvedValue(
      new Response('throttled', { status: 429 })
    );
    vi.stubGlobal('fetch', fetchMock);
    const client = new AmazonClient(tokenProvider);
    await expect(
      client.request(writeOp, 'ATVPDKIKX0DER', {
        body: { value: 1 }, retries: 4
      })
    ).rejects.toBeInstanceOf(AmazonHttpError);
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it('returns a terminal 401 and releases the idempotency reservation', async () => {
    const fetchMock = vi.fn()
      .mockResolvedValueOnce(new Response('unauthorized', { status: 401 }))
      .mockResolvedValueOnce(new Response('{"ok":true}', { status: 200 }));
    vi.stubGlobal('fetch', fetchMock);
    const client = new AmazonClient(
      tokenProvider, undefined, undefined, undefined,
      { store: new MemoryIdempotencyStore(), sellerId: 'SELLER1', windowMs: 60_000 }
    );
    await expect(
      client.request(writeOp, 'ATVPDKIKX0DER', {
        body: { value: 1 }, retries: 0
      })
    ).rejects.toBeInstanceOf(AmazonHttpError);
    await expect(
      client.request(writeOp, 'ATVPDKIKX0DER', {
        body: { value: 1 }, retries: 0
      })
    ).resolves.toEqual({ ok: true });
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  it('distinguishes otherwise identical mutations with different custom headers', async () => {
    const fetchMock = vi.fn().mockImplementation(async () =>
      new Response('{"ok":true}', { status: 200 })
    );
    vi.stubGlobal('fetch', fetchMock);
    const client = new AmazonClient(
      tokenProvider, undefined, undefined, undefined,
      { store: new MemoryIdempotencyStore(), sellerId: 'SELLER1', windowMs: 60_000 }
    );
    await client.request(writeOp, 'ATVPDKIKX0DER', {
      body: { value: 1 }, headers: { 'x-amz-access-token-extra': 'A' }
    });
    await client.request(writeOp, 'ATVPDKIKX0DER', {
      body: { value: 1 }, headers: { 'x-amz-access-token-extra': 'B' }
    });
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

});
