import { afterEach, describe, expect, it, vi } from 'vitest';
import { AmazonClient, MarketplaceScopeError } from '../src/core/amazon-client.js';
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
    const writeOp: OperationDescriptor = {
      id: 'test.create',
      method: 'POST',
      path: '/test/create',
      risk: 'high-risk-write',
      defaultRatePerSecond: 1000,
      defaultBurst: 5
    };

    await expect(
      client.request(writeOp, 'ATVPDKIKX0DER', { body: { value: 1 }, retries: 4 })
    ).rejects.toThrow(/outcome is unknown and was not retried/);

    expect(fetchMock).toHaveBeenCalledTimes(1);
  });
});
