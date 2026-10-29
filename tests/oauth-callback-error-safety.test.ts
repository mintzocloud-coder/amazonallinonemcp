import { describe, expect, it } from 'vitest';
import { SellerCentralOAuthProvider } from '../src/auth/oauth-provider.js';
import { AdsOAuthController } from '../src/ads/oauth.js';
import type { AmazonOAuthTokens } from '../src/auth/persistent-oauth-store.js';

const sensitive = 'secret-refresh-token-DO-NOT-EXPOSE';

function response() {
  return {
    statusCode: 200,
    body: '',
    status(code: number) { this.statusCode = code; return this; },
    send(body: string) { this.body = body; return this; }
  };
}

const sellerConfig = {
  clientId: 'client',
  clientSecret: 'client-secret',
  applicationId: 'app',
  redirectUri: 'http://localhost/callback',
  enrich: async (tokens: AmazonOAuthTokens) => tokens
};

const callbackRequest = { query: { state: 'pending', code: 'oauth-code' } };

describe('public OAuth callback error boundaries', () => {
  it('does not expose Seller Central provider errors to the browser', async () => {
    const store = {
      async takePending() { return { action: 'add_account', familyId: 'family' }; }
    };
    const provider = new SellerCentralOAuthProvider(sellerConfig, store as any);
    Object.assign(provider, {
      exchangeAmazonCode: async () => { throw new Error(sensitive); }
    });
    const res = response();
    await provider.handleAmazonCallback(callbackRequest as any, res as any);
    expect(res.statusCode).toBe(500);
    expect(res.body).toBe('Amazon authorization could not be completed. Please retry.');
    expect(res.body).not.toContain(sensitive);
  });

  it('handles Seller Central pending-state storage failures without leaking details', async () => {
    const store = {
      async takePending() { throw new Error(sensitive); }
    };
    const provider = new SellerCentralOAuthProvider(sellerConfig, store as any);
    const res = response();
    await expect(provider.handleAmazonCallback(callbackRequest as any, res as any))
      .resolves.toBeUndefined();
    expect(res.statusCode).toBe(500);
    expect(res.body).not.toContain(sensitive);
  });

  it('does not expose Amazon Ads token-exchange errors to the browser', async () => {
    const store = {
      async takePending() { return { sellerId: 'seller-1', region: 'na' }; }
    };
    const controller = new AdsOAuthController({
      clientId: 'client',
      clientSecret: 'client-secret',
      redirectUri: 'http://localhost/callback'
    }, store as any);
    Object.assign(controller, {
      exchangeCode: async () => { throw new Error(sensitive); }
    });
    const res = response();
    await controller.callback(callbackRequest as any, res as any);
    expect(res.statusCode).toBe(500);
    expect(res.body).toBe('Amazon Ads authorization could not be completed. Please retry.');
    expect(res.body).not.toContain(sensitive);
  });

  it('handles Amazon Ads pending-state storage failures without leaking details', async () => {
    const store = {
      async takePending() { throw new Error(sensitive); }
    };
    const controller = new AdsOAuthController({
      clientId: 'client',
      clientSecret: 'client-secret',
      redirectUri: 'http://localhost/callback'
    }, store as any);
    const res = response();
    await expect(controller.callback(callbackRequest as any, res as any))
      .resolves.toBeUndefined();
    expect(res.statusCode).toBe(500);
    expect(res.body).not.toContain(sensitive);
  });
});
