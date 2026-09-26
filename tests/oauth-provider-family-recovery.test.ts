import { describe, expect, it } from 'vitest';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { AesGcmEnvelope } from '../src/security/encrypted-store.js';
import { SellerConnectionStore } from '../src/auth/seller-connections.js';
import { SellerCentralOAuthProvider } from '../src/auth/oauth-provider.js';
import type { AmazonOAuthTokens } from '../src/auth/persistent-oauth-store.js';

const KEY = Buffer.alloc(32, 9);

async function tempConnections() {
  const dir = await mkdtemp(join(tmpdir(), 'amazon-mcp-family-recovery-'));
  const store = await SellerConnectionStore.open(
    join(dir, 'seller-connections.enc'),
    new AesGcmEnvelope(KEY)
  );
  return { dir, store };
}

function amazonTokens(sellerId: string): AmazonOAuthTokens {
  return {
    accessToken: 'access',
    refreshToken: 'refresh',
    expiresAt: Date.now() + 3600_000,
    tokenType: 'Bearer',
    sellerId,
    marketplaceIds: ['ATVPDKIKX0DER']
  };
}

/**
 * Minimal fake for the bearer store: a pre-multi-seller refresh lineage
 * (familyId absent) plus an issue() that records which family the refresh
 * lineage was attached to.
 */
function fakeClientStore(sellerId: string) {
  const issued: Array<{ familyId?: string }> = [];
  const store = {
    async takeRefresh(_token: string, _clientId: string) {
      return {
        clientId: 'c1',
        scopes: ['mcp:tools'],
        expiresAt: Date.now() + 3600_000,
        amazon: amazonTokens(sellerId),
        familyId: undefined
      } as any;
    },
    async issue(input: { clientId: string; scopes: string[]; amazon: AmazonOAuthTokens; familyId?: string }) {
      issued.push(input);
      return { accessToken: 'at', refreshToken: 'rt', expiresIn: 3600 };
    }
  };
  return { store, issued };
}

const providerConfig = {
  clientId: 'c1',
  clientSecret: 'secret',
  applicationId: 'app',
  redirectUri: 'http://localhost/callback',
  enrich: async (t: AmazonOAuthTokens) => t
};

describe('exchangeRefreshToken family recovery', () => {
  it('mints a fresh family when two families share the sellerId', async () => {
    const { dir, store } = await tempConnections();
    try {
      await store.upsertConnection('family-a', {
        sellerId: 'SELLER_X',
        refreshToken: 'token-a',
        marketplaceIds: []
      });
      await store.upsertConnection('family-b', {
        sellerId: 'SELLER_X',
        refreshToken: 'token-b',
        marketplaceIds: []
      });
      expect(await store.findFamiliesBySellerId('SELLER_X')).toEqual(
        expect.arrayContaining(['family-a', 'family-b'])
      );

      const { store: clientStore, issued } = fakeClientStore('SELLER_X');
      const provider = new SellerCentralOAuthProvider(
        providerConfig,
        clientStore as any,
        store
      );
      await provider.exchangeRefreshToken({ client_id: 'c1' } as any, 'old-refresh');

      expect(issued).toHaveLength(1);
      const familyId = issued[0].familyId;
      // Never attaches to the other login's family.
      expect(familyId).not.toBe('family-a');
      expect(familyId).not.toBe('family-b');
      expect(familyId).toBeTruthy();
    } finally {
      await rm(dir, { recursive: true, force: true });
    }
  });

  it('recovers the family when exactly one family matches the sellerId', async () => {
    const { dir, store } = await tempConnections();
    try {
      await store.upsertConnection('family-only', {
        sellerId: 'SELLER_Y',
        refreshToken: 'token-y',
        marketplaceIds: []
      });
      const { store: clientStore, issued } = fakeClientStore('SELLER_Y');
      const provider = new SellerCentralOAuthProvider(
        providerConfig,
        clientStore as any,
        store
      );
      await provider.exchangeRefreshToken({ client_id: 'c1' } as any, 'old-refresh');
      expect(issued).toHaveLength(1);
      expect(issued[0].familyId).toBe('family-only');
    } finally {
      await rm(dir, { recursive: true, force: true });
    }
  });

  it('mints a fresh family when no family matches the sellerId', async () => {
    const { dir, store } = await tempConnections();
    try {
      const { store: clientStore, issued } = fakeClientStore('SELLER_Z');
      const provider = new SellerCentralOAuthProvider(
        providerConfig,
        clientStore as any,
        store
      );
      await provider.exchangeRefreshToken({ client_id: 'c1' } as any, 'old-refresh');
      expect(issued).toHaveLength(1);
      expect(issued[0].familyId).toBeTruthy();
    } finally {
      await rm(dir, { recursive: true, force: true });
    }
  });
});
