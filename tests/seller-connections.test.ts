import { describe, expect, it } from 'vitest';
import { mkdir, mkdtemp, readFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { AesGcmEnvelope } from '../src/security/encrypted-store.js';
import {
  SellerConnectionStore,
  ensureFamilyConnection,
  publicConnectionView,
  selectSellerConnection,
  withSellerConnections,
  type SellerConnection
} from '../src/auth/seller-connections.js';
import { withAmazonSession } from '../src/auth/context.js';
import { PersistentOAuthStore } from '../src/auth/persistent-oauth-store.js';
import {
  listConnectedSellers,
  setPrimarySellerAccount
} from '../src/mcp/register-accounts.js';

const KEY = Buffer.alloc(32, 9);

async function tempStore() {
  const dir = await mkdtemp(join(tmpdir(), 'amazon-mcp-connections-'));
  const store = await SellerConnectionStore.open(
    join(dir, 'seller-connections.enc'),
    new AesGcmEnvelope(KEY)
  );
  return { dir, store, path: join(dir, 'seller-connections.enc') };
}

function connection(overrides: Partial<SellerConnection> = {}): SellerConnection {
  return {
    sellerId: 'SELLER_A',
    label: 'Seller SELLER_A',
    marketplaceIds: ['ATVPDKIKX0DER'],
    refreshToken: 'refresh-token-a',
    isPrimary: true,
    connectedAt: 1,
    lastUsedAt: 1,
    ...overrides
  };
}

describe('SellerConnectionStore', () => {
  it('round-trips connections and keeps refresh tokens encrypted at rest', async () => {
    const { dir, store, path } = await tempStore();
    try {
      await store.upsertConnection('family-1', {
        sellerId: 'SELLER_A',
        refreshToken: 'super-secret-refresh',
        marketplaceIds: ['ATVPDKIKX0DER']
      });
      const raw = await readFile(path, 'utf8');
      expect(raw).not.toContain('super-secret-refresh');

      const reopened = await SellerConnectionStore.open(path, new AesGcmEnvelope(KEY));
      const family = await reopened.getFamily('family-1');
      expect(family.connections).toHaveLength(1);
      expect(family.connections[0]).toMatchObject({
        sellerId: 'SELLER_A',
        refreshToken: 'super-secret-refresh',
        label: 'Seller SELLER_A',
        isPrimary: true
      });
    } finally {
      await rm(dir, { recursive: true, force: true });
    }
  });

  it('makes the first connection primary and later ones secondary', async () => {
    const { dir, store } = await tempStore();
    try {
      const first = await store.upsertConnection('family-1', {
        sellerId: 'SELLER_A',
        refreshToken: 'token-a',
        marketplaceIds: ['ATVPDKIKX0DER'],
        label: 'Main store'
      });
      const second = await store.upsertConnection('family-1', {
        sellerId: 'SELLER_B',
        refreshToken: 'token-b',
        marketplaceIds: ['A21TJRUUN4KGV']
      });
      expect(first.isPrimary).toBe(true);
      expect(first.label).toBe('Main store');
      expect(second.isPrimary).toBe(false);
      expect(second.label).toBe('Seller SELLER_B');
    } finally {
      await rm(dir, { recursive: true, force: true });
    }
  });

  it('re-upsert refreshes tokens but keeps primary flag and label', async () => {
    const { dir, store } = await tempStore();
    try {
      await store.upsertConnection('family-1', {
        sellerId: 'SELLER_A',
        refreshToken: 'token-a',
        marketplaceIds: ['ATVPDKIKX0DER'],
        label: 'Main store'
      });
      const updated = await store.upsertConnection('family-1', {
        sellerId: 'SELLER_A',
        refreshToken: 'token-a-rotated',
        marketplaceIds: ['ATVPDKIKX0DER', 'A21TJRUUN4KGV']
      });
      expect(updated.refreshToken).toBe('token-a-rotated');
      expect(updated.marketplaceIds).toEqual(['ATVPDKIKX0DER', 'A21TJRUUN4KGV']);
      expect(updated.isPrimary).toBe(true);
      expect(updated.label).toBe('Main store');
    } finally {
      await rm(dir, { recursive: true, force: true });
    }
  });

  it('setPrimary flips the primary and rejects unknown sellers with valid ids', async () => {
    const { dir, store } = await tempStore();
    try {
      await store.upsertConnection('family-1', {
        sellerId: 'SELLER_A', refreshToken: 'token-a', marketplaceIds: []
      });
      await store.upsertConnection('family-1', {
        sellerId: 'SELLER_B', refreshToken: 'token-b', marketplaceIds: []
      });
      const updated = await store.setPrimary('family-1', 'SELLER_B');
      expect(updated.find(c => c.sellerId === 'SELLER_B')?.isPrimary).toBe(true);
      expect(updated.find(c => c.sellerId === 'SELLER_A')?.isPrimary).toBe(false);

      await expect(store.setPrimary('family-1', 'SELLER_X')).rejects.toThrow(
        'Unknown sellerId "SELLER_X" for this login. Connected sellers: SELLER_A, SELLER_B.'
      );
    } finally {
      await rm(dir, { recursive: true, force: true });
    }
  });

  it('findFamilyBySellerId recovers the family for a seller', async () => {
    const { dir, store } = await tempStore();
    try {
      await store.upsertConnection('family-9', {
        sellerId: 'SELLER_Z', refreshToken: 'token-z', marketplaceIds: []
      });
      await expect(store.findFamilyBySellerId('SELLER_Z')).resolves.toBe('family-9');
      await expect(store.findFamilyBySellerId('NOPE')).resolves.toBeUndefined();
    } finally {
      await rm(dir, { recursive: true, force: true });
    }
  });

  it('rolls back failed seller writes and recovers after filesystem repair', async () => {
    const { dir, store, path } = await tempStore();
    try {
      await store.upsertConnection('family-1', {
        sellerId: 'SELLER_A', refreshToken: 'original-token', marketplaceIds: []
      });
      // A directory at the target path forces the atomic rename to fail.
      await rm(path);
      await mkdir(path);
      await expect(store.upsertConnection('family-1', {
        sellerId: 'SELLER_B', refreshToken: 'not-persisted', marketplaceIds: []
      })).rejects.toThrow();
      expect((await store.getFamily('family-1')).connections.map(c => c.sellerId))
        .toEqual(['SELLER_A']);

      await expect(store.upsertConnection('family-1', {
        sellerId: 'SELLER_A', refreshToken: 'failed-rotation', marketplaceIds: []
      })).rejects.toThrow();
      expect((await store.getFamily('family-1')).connections[0].refreshToken)
        .toBe('original-token');

      await rm(path, { recursive: true });
      await store.upsertConnection('family-1', {
        sellerId: 'SELLER_B', refreshToken: 'recovered-token', marketplaceIds: []
      });
      const reopened = await SellerConnectionStore.open(path, new AesGcmEnvelope(KEY));
      expect((await reopened.getFamily('family-1')).connections.map(c => c.sellerId))
        .toEqual(['SELLER_A', 'SELLER_B']);
      expect((await reopened.getFamily('family-1')).connections[0].refreshToken)
        .toBe('original-token');
    } finally {
      await rm(dir, { recursive: true, force: true });
    }
  });

  it('does not expose a failed primary change and can retry it', async () => {
    const { dir, store, path } = await tempStore();
    try {
      await store.upsertConnection('family-1', {
        sellerId: 'SELLER_A', refreshToken: 'a', marketplaceIds: []
      });
      await store.upsertConnection('family-1', {
        sellerId: 'SELLER_B', refreshToken: 'b', marketplaceIds: []
      });
      await rm(path);
      await mkdir(path);
      await expect(store.setPrimary('family-1', 'SELLER_B')).rejects.toThrow();
      expect((await store.getFamily('family-1')).connections.find(c => c.isPrimary)?.sellerId)
        .toBe('SELLER_A');
      await rm(path, { recursive: true });
      await store.setPrimary('family-1', 'SELLER_B');
      const reopened = await SellerConnectionStore.open(path, new AesGcmEnvelope(KEY));
      expect((await reopened.getFamily('family-1')).connections.find(c => c.isPrimary)?.sellerId)
        .toBe('SELLER_B');
    } finally {
      await rm(dir, { recursive: true, force: true });
    }
  });

  it('serializes concurrent seller mutations without losing connections', async () => {
    const { dir, store, path } = await tempStore();
    try {
      await Promise.all(['A', 'B', 'C', 'D'].map(sellerId =>
        store.upsertConnection('family-1', {
          sellerId, refreshToken: 'token-' + sellerId, marketplaceIds: []
        })
      ));
      const reopened = await SellerConnectionStore.open(path, new AesGcmEnvelope(KEY));
      const sellers = (await reopened.getFamily('family-1')).connections;
      expect(sellers.map(c => c.sellerId)).toEqual(['A', 'B', 'C', 'D']);
      expect(sellers.filter(c => c.isPrimary).map(c => c.sellerId)).toEqual(['A']);
    } finally {
      await rm(dir, { recursive: true, force: true });
    }
  });

  it('publicConnectionView never exposes refresh tokens', async () => {
    const view = publicConnectionView(connection());
    expect(view).toEqual({
      sellerId: 'SELLER_A',
      label: 'Seller SELLER_A',
      marketplaceIds: ['ATVPDKIKX0DER'],
      isPrimary: true
    });
    expect(JSON.stringify(view)).not.toContain('refresh-token-a');
  });
});

describe('selectSellerConnection', () => {
  const connections = [
    connection({ sellerId: 'SELLER_A', isPrimary: true }),
    connection({ sellerId: 'SELLER_B', isPrimary: false })
  ];

  it('defaults to the primary connection when no sellerId is given', () => {
    expect(selectSellerConnection(connections).sellerId).toBe('SELLER_A');
  });

  it('selects a requested connection by sellerId', () => {
    expect(selectSellerConnection(connections, 'SELLER_B').sellerId).toBe('SELLER_B');
  });

  it('throws a hard error naming valid sellerIds for unknown sellers', () => {
    expect(() => selectSellerConnection(connections, 'SELLER_X')).toThrow(
      'Unknown sellerId "SELLER_X" for this login. Connected sellers: SELLER_A, SELLER_B.'
    );
  });

  it('never leaks refresh tokens in the validation error', () => {
    const withSecrets = [
      connection({ sellerId: 'SELLER_A', refreshToken: 'shh-a' }),
      connection({ sellerId: 'SELLER_B', refreshToken: 'shh-b' })
    ];
    try {
      selectSellerConnection(withSecrets, 'SELLER_X');
      expect.unreachable();
    } catch (error) {
      const message = (error as Error).message;
      expect(message).not.toContain('shh-a');
      expect(message).not.toContain('shh-b');
    }
  });

  it('throws when no connections exist', () => {
    expect(() => selectSellerConnection([])).toThrow(
      'No seller accounts are connected for this login.'
    );
  });
});

describe('ensureFamilyConnection', () => {
  it('migrates a bearer-bound seller as the primary connection', async () => {
    const { dir, store } = await tempStore();
    try {
      await ensureFamilyConnection(store, 'legacy-family', {
        accessToken: 'at',
        refreshToken: 'legacy-refresh',
        expiresAt: Date.now() + 1000,
        tokenType: 'bearer',
        sellerId: 'SELLER_LEGACY',
        marketplaceIds: ['ATVPDKIKX0DER']
      });
      const family = await store.getFamily('legacy-family');
      expect(family.connections).toHaveLength(1);
      expect(family.connections[0]).toMatchObject({
        sellerId: 'SELLER_LEGACY',
        isPrimary: true
      });
      // Second call is a no-op.
      await ensureFamilyConnection(store, 'legacy-family', {
        accessToken: 'at',
        refreshToken: 'legacy-refresh',
        expiresAt: Date.now() + 1000,
        tokenType: 'bearer',
        sellerId: 'SELLER_LEGACY',
        marketplaceIds: ['ATVPDKIKX0DER']
      });
      expect((await store.getFamily('legacy-family')).connections).toHaveLength(1);
    } finally {
      await rm(dir, { recursive: true, force: true });
    }
  });
});

describe('session family id on OAuth records', () => {
  async function tempOAuthStore() {
    const dir = await mkdtemp(join(tmpdir(), 'amazon-mcp-oauth-'));
    const store = await PersistentOAuthStore.open(join(dir, 'oauth.enc'), KEY);
    return { dir, store };
  }

  const amazonTokens = {
    accessToken: 'at',
    refreshToken: 'rt',
    expiresAt: Date.now() + 3600_000,
    tokenType: 'bearer',
    sellerId: 'SELLER_A',
    marketplaceIds: ['ATVPDKIKX0DER']
  };

  it('issue() mints a familyId stored on both access and refresh records', async () => {
    const { dir, store } = await tempOAuthStore();
    try {
      const issued = await store.issue({
        clientId: 'client-1', scopes: ['mcp:tools'], amazon: amazonTokens
      });
      const access = store.getAccess(issued.accessToken);
      const refresh = await store.getRefresh(issued.refreshToken);
      expect(access?.familyId).toMatch(/^[0-9a-f-]{36}$/);
      expect(refresh?.familyId).toBe(access?.familyId);
    } finally {
      await rm(dir, { recursive: true, force: true });
    }
  });

  it('takeRefresh -> issue propagates the same familyId', async () => {
    const { dir, store } = await tempOAuthStore();
    try {
      const first = await store.issue({
        clientId: 'client-1', scopes: [], amazon: amazonTokens, familyId: 'family-keep'
      });
      const taken = await store.takeRefresh(first.refreshToken, 'client-1');
      expect(taken?.familyId).toBe('family-keep');
      const second = await store.issue({
        clientId: 'client-1', scopes: [], amazon: taken!.amazon, familyId: taken!.familyId
      });
      expect(store.getAccess(second.accessToken)?.familyId).toBe('family-keep');
    } finally {
      await rm(dir, { recursive: true, force: true });
    }
  });

  it('createPending round-trips add_account extras', async () => {
    const { dir, store } = await tempOAuthStore();
    try {
      const pending = await store.createPending(
        { client_id: 'client-1' } as never,
        { codeChallenge: 'add-account', redirectUri: 'https://x/cb' } as never,
        { action: 'add_account', familyId: 'family-1', label: 'Second store' }
      );
      const read = store.getPending(pending.id);
      expect(read).toMatchObject({
        action: 'add_account',
        familyId: 'family-1',
        label: 'Second store'
      });
    } finally {
      await rm(dir, { recursive: true, force: true });
    }
  });
});

describe('account tools', () => {
  async function withContext<T>(fn: () => Promise<T>): Promise<T> {
    const { dir, store } = await tempStore();
    try {
      await store.upsertConnection('family-1', {
        sellerId: 'SELLER_A', refreshToken: 'token-a', marketplaceIds: ['ATVPDKIKX0DER']
      });
      await store.upsertConnection('family-1', {
        sellerId: 'SELLER_B', refreshToken: 'token-b', marketplaceIds: ['A21TJRUUN4KGV']
      });
      const family = await store.getFamily('family-1');
      return await withSellerConnections({
        familyId: 'family-1',
        connections: family.connections,
        primarySellerId: 'SELLER_A',
        store
      }, fn);
    } finally {
      await rm(dir, { recursive: true, force: true });
    }
  }

  it('list_connected_sellers returns token-free summaries with the primary flagged', async () => {
    const result = await withContext(() => listConnectedSellers());
    expect(result).toEqual([
      { sellerId: 'SELLER_A', label: 'Seller SELLER_A', marketplaceIds: ['ATVPDKIKX0DER'], isPrimary: true },
      { sellerId: 'SELLER_B', label: 'Seller SELLER_B', marketplaceIds: ['A21TJRUUN4KGV'], isPrimary: false }
    ]);
    expect(JSON.stringify(result)).not.toContain('token-a');
  });

  it('set_primary_seller flips the primary account', async () => {
    const result = await withContext(() => setPrimarySellerAccount('SELLER_B'));
    expect(result.find(c => c.sellerId === 'SELLER_B')?.isPrimary).toBe(true);
    expect(result.find(c => c.sellerId === 'SELLER_A')?.isPrimary).toBe(false);
  });

  it('set_primary_seller rejects unknown sellers', async () => {
    await expect(withContext(() => setPrimarySellerAccount('SELLER_X'))).rejects.toThrow(
      'Unknown sellerId "SELLER_X"'
    );
  });

  it('set_primary_seller is remote-only without a connection context', async () => {
    await expect(setPrimarySellerAccount('SELLER_A')).rejects.toThrow(
      'only available in remote mode'
    );
  });

  it('list_connected_sellers falls back to the single stdio seller', async () => {
    const result = await withAmazonSession(
      {
        sellerId: 'STDIO_SELLER',
        refreshToken: 'rt',
        marketplaceIds: ['ATVPDKIKX0DER']
      },
      () => listConnectedSellers()
    );
    expect(result).toEqual([
      { sellerId: 'STDIO_SELLER', label: 'Default seller', marketplaceIds: ['ATVPDKIKX0DER'], isPrimary: true }
    ]);
  });
});
