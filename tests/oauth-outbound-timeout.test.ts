import { afterEach, describe, expect, it, vi } from 'vitest';
import { SellerCentralOAuthProvider } from '../src/auth/oauth-provider.js';
import { AdsOAuthController } from '../src/ads/oauth.js';
import {
  ADS_REQUEST_TIMEOUT_MS,
  LWA_REQUEST_TIMEOUT_MS
} from '../src/core/fetch-timeout.js';

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

function response() {
  return {
    statusCode: 200,
    body: '',
    status(code: number) { this.statusCode = code; return this; },
    send(body: string) { this.body = body; return this; },
    redirect(url: string) { this.body = url; return this; },
    type(_contentType: string) { return this; }
  };
}

const callbackRequest = {
  query: { state: 'synthetic-state', code: 'synthetic-code', selling_partner_id: 'SELLER_1' }
};

function sellerProvider() {
  return new SellerCentralOAuthProvider({
    clientId: 'synthetic-client',
    clientSecret: 'synthetic-secret',
    applicationId: 'synthetic-app',
    redirectUri: 'http://localhost/oauth/amazon/callback',
    enrich: async tokens => tokens
  }, {
    takePending: async () => ({ action: 'add_account', familyId: 'family-1' })
  } as any);
}

function adsController(setSeller = vi.fn()) {
  return new AdsOAuthController({
    clientId: 'synthetic-client',
    clientSecret: 'synthetic-secret',
    redirectUri: 'http://localhost/oauth/ads/callback'
  }, {
    takePending: async () => ({ sellerId: 'SELLER_1', region: 'na' }),
    setSeller
  } as any);
}

function hangingFetch() {
  return vi.fn((_url: unknown, init: RequestInit) =>
    new Promise<Response>((_resolve, reject) => {
      init.signal?.addEventListener('abort', () => {
        reject((init.signal as AbortSignal).reason);
      }, { once: true });
    })
  );
}

describe('OAuth outbound request timeouts', () => {
  it('bounds Seller Central code exchange and sanitizes timeout errors', async () => {
    vi.useFakeTimers();
    const fetchMock = hangingFetch();
    vi.stubGlobal('fetch', fetchMock);
    const res = response();
    const pending = sellerProvider().handleAmazonCallback(callbackRequest as any, res as any);
    await vi.advanceTimersByTimeAsync(LWA_REQUEST_TIMEOUT_MS);
    await pending;

    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(fetchMock.mock.calls[0]?.[1]?.signal).toBeInstanceOf(AbortSignal);
    expect(res.statusCode).toBe(500);
    expect(res.body).toBe('Amazon authorization could not be completed. Please retry.');
    expect(res.body).not.toContain('api.amazon.com');
  });

  it('bounds Ads token exchange and profile discovery on successful linking', async () => {
    const fetchMock = vi.fn()
      .mockResolvedValueOnce(new Response(JSON.stringify({
        access_token: 'synthetic-access', refresh_token: 'synthetic-refresh'
      }), { status: 200 }))
      .mockResolvedValueOnce(new Response(JSON.stringify([
        { profileId: 123, countryCode: 'US' }
      ]), { status: 200 }));
    vi.stubGlobal('fetch', fetchMock);
    const setSeller = vi.fn();
    const res = response();
    await adsController(setSeller).callback(callbackRequest as any, res as any);

    expect(res.statusCode).toBe(200);
    expect(fetchMock).toHaveBeenCalledTimes(2);
    for (const [, init] of fetchMock.mock.calls) {
      expect(init.signal).toBeInstanceOf(AbortSignal);
    }
    expect(setSeller).toHaveBeenCalledWith(expect.objectContaining({
      sellerId: 'SELLER_1', selectedProfileId: '123'
    }));
  });

  it('bounds stalled Ads profile discovery without saving a partial session', async () => {
    vi.useFakeTimers();
    const stalled = hangingFetch();
    const fetchMock = vi.fn()
      .mockResolvedValueOnce(new Response(JSON.stringify({
        access_token: 'synthetic-access', refresh_token: 'synthetic-refresh'
      }), { status: 200 }))
      .mockImplementation(stalled);
    vi.stubGlobal('fetch', fetchMock);
    const setSeller = vi.fn();
    const res = response();
    const pending = adsController(setSeller).callback(callbackRequest as any, res as any);
    await vi.advanceTimersByTimeAsync(ADS_REQUEST_TIMEOUT_MS);
    await pending;

    expect(fetchMock).toHaveBeenCalledTimes(2);
    expect(res.statusCode).toBe(500);
    expect(res.body).toBe('Amazon Ads authorization could not be completed. Please retry.');
    expect(setSeller).not.toHaveBeenCalled();
  });
});
