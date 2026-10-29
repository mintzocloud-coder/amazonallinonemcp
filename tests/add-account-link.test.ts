import { describe, expect, it } from 'vitest';
import { SellerCentralOAuthProvider } from '../src/auth/oauth-provider.js';
import { setAddAccountLinkProvider } from '../src/auth/add-account-link.js';
import { getAddAccountLink } from '../src/mcp/register-accounts.js';
import { withSellerConnections } from '../src/auth/seller-connections.js';
import type { AmazonOAuthTokens } from '../src/auth/persistent-oauth-store.js';

const config = {
  clientId: 'client',
  clientSecret: 'not-a-real-secret',
  applicationId: 'app',
  redirectUri: 'http://localhost/callback',
  enrich: async (tokens: AmazonOAuthTokens) => tokens
};

describe('seller consent link', () => {
  it('creates a single-use pending state for the requested session family', async () => {
    const pending: Array<{ client: any; params: any; extra: any }> = [];
    const store = {
      async createPending(client: any, params: any, extra: any) {
        pending.push({ client, params, extra });
        return { id: 'pending-id' };
      }
    };
    const provider = new SellerCentralOAuthProvider(config, store as any);
    const link = new URL(await provider.createAddAccountLink({ familyId: 'family-1', label: 'Second' }));
    expect(link.hostname).toBe('sellercentral.amazon.com');
    expect(link.searchParams.get('state')).toBe('pending-id');
    expect(link.searchParams.get('redirect_uri')).toBe(config.redirectUri);
    expect(pending).toHaveLength(1);
    expect(pending[0].extra).toEqual({ action: 'add_account', familyId: 'family-1', label: 'Second' });
    expect(pending[0].client.client_id).toBe('mcp-add-account');
  });

  it('selects the correct EU and FE Seller Central consent hosts and persists region', async () => {
    const pending: any[] = [];
    const store = {
      async createPending(_client: any, _params: any, extra: any) {
        pending.push(extra);
        return { id: 'regional-state' };
      }
    };
    const provider = new SellerCentralOAuthProvider(config, store as any);
    const eu = new URL(await provider.createAddAccountLink({ familyId: 'family-1', region: 'EU' }));
    const fe = new URL(await provider.createAddAccountLink({ familyId: 'family-1', region: 'FE' }));
    expect(eu.hostname).toBe('sellercentral-europe.amazon.com');
    expect(fe.hostname).toBe('sellercentral.amazon.co.jp');
    expect(pending.map(p => p.region)).toEqual(['EU','FE']);
  });

  it('rejects calls without authenticated remote context', async () => {
    await expect(getAddAccountLink({})).rejects.toThrow('authenticated remote');
  });

  it('binds link creation to the caller family, not an input family ID', async () => {
    const seen: Array<{familyId:string;region?:string}> = [];
    setAddAccountLinkProvider(async input => {
      seen.push({familyId:input.familyId,region:input.region});
      return 'https://sellercentral.amazon.com/apps/authorize/consent?state=one-time';
    });
    try {
      const context = { familyId: 'family-B', connections: [], store: {} as any };
      const result = await withSellerConnections(context, () => getAddAccountLink({ label: 'Seller B', region: 'EU' }));
      expect(result.expiresInMinutes).toBe(10);
      expect(result.authorizationUrl).toContain('state=one-time');
      expect(seen).toEqual([{familyId:'family-B',region:'EU'}]);
    } finally {
      setAddAccountLinkProvider(undefined);
    }
  });

  it('fails closed if remote provider was not configured', async () => {
    setAddAccountLinkProvider(undefined);
    await expect(withSellerConnections(
      { familyId: 'family-1', connections: [], store: {} as any },
      () => getAddAccountLink({})
    )).rejects.toThrow('not configured');
  });
});
