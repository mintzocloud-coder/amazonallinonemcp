import { describe, expect, it } from 'vitest';
import { SellerCentralOAuthProvider } from '../src/auth/oauth-provider.js';
import type { AmazonOAuthTokens } from '../src/auth/persistent-oauth-store.js';

const amazon: AmazonOAuthTokens = {
  accessToken: 'amazon-access',
  refreshToken: 'amazon-refresh',
  expiresAt: Date.now() + 3600_000,
  tokenType: 'Bearer',
  sellerId: 'seller-1',
  marketplaceIds: ['ATVPDKIKX0DER']
};

function harness(grantedScopes: string[] = ['mcp:tools']) {
  let consumed = 0;
  const issued: string[][] = [];
  const refresh = {
    clientId: 'client-1',
    scopes: grantedScopes,
    expiresAt: Date.now() + 3600_000,
    amazon,
    familyId: 'family-1'
  };
  const store = {
    async getRefresh(token: string) {
      return token === 'refresh-1' ? refresh : undefined;
    },
    async takeRefresh(token: string, clientId: string) {
      if (token !== 'refresh-1' || clientId !== refresh.clientId) return undefined;
      consumed++;
      return refresh;
    },
    async issue(input: { scopes: string[] }) {
      issued.push(input.scopes);
      return { accessToken: 'access-2', refreshToken: 'refresh-2', expiresIn: 3600 };
    }
  };
  const provider = new SellerCentralOAuthProvider({
    clientId: 'lwa-client',
    clientSecret: 'dummy-secret',
    applicationId: 'app-id',
    redirectUri: 'http://localhost/callback',
    enrich: async tokens => tokens
  }, store as any);
  return { provider, issued, getConsumed: () => consumed };
}

const client = { client_id: 'client-1' } as any;

describe('OAuth refresh scope integrity', () => {
  it('rejects expanded scopes without consuming the valid refresh token', async () => {
    const h = harness();
    await expect(h.provider.exchangeRefreshToken(
      client, 'refresh-1', ['mcp:tools', 'admin:all']
    )).rejects.toThrow('original grant');
    expect(h.getConsumed()).toBe(0);
    expect(h.issued).toEqual([]);
  });

  it('rejects an unrelated client without consuming the token', async () => {
    const h = harness();
    await expect(h.provider.exchangeRefreshToken(
      { client_id: 'another-client' } as any, 'refresh-1', ['mcp:tools']
    )).rejects.toThrow('Invalid refresh token');
    expect(h.getConsumed()).toBe(0);
  });

  it('preserves the original scopes when no scopes are requested', async () => {
    const h = harness(['mcp:tools', 'mcp:read']);
    const result = await h.provider.exchangeRefreshToken(client, 'refresh-1');
    expect(result.scope).toBe('mcp:tools mcp:read');
    expect(h.issued).toEqual([['mcp:tools', 'mcp:read']]);
    expect(h.getConsumed()).toBe(1);
  });

  it('allows a subset of the original scopes', async () => {
    const h = harness(['mcp:tools', 'mcp:read']);
    const result = await h.provider.exchangeRefreshToken(
      client, 'refresh-1', ['mcp:read']
    );
    expect(result.scope).toBe('mcp:read');
    expect(h.issued).toEqual([['mcp:read']]);
    expect(h.getConsumed()).toBe(1);
  });
});
