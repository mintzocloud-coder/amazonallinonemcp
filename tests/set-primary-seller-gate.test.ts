import { describe, expect, it, vi } from 'vitest';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import type { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { AesGcmEnvelope } from '../src/security/encrypted-store.js';
import { SellerConnectionStore, withSellerConnections } from '../src/auth/seller-connections.js';
import { withApprovalGrant } from '../src/security/approval.js';
import { registerAccountTools } from '../src/mcp/register-accounts.js';

const KEY = Buffer.alloc(32, 9);

interface CapturedTool {
  name: string;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  config: any;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  handler: (...args: any[]) => any;
}

function makeFakeServer() {
  const tools: CapturedTool[] = [];
  const server = {
    tools,
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    registerTool(name: string, config: any, handler: (...args: any[]) => any) {
      tools.push({ name, config, handler });
      return { remove: () => {} };
    }
  };
  return { server: server as unknown as McpServer, tools };
}

function approvalGrant() {
  return {
    approvalId: 'set-primary-seller-test',
    toolName: 'set_primary_seller',
    sellerId: 'SELLER_A',
    scopeId: 'ATVPDKIKX0DER',
    marketplaceId: 'ATVPDKIKX0DER',
    expiresAt: Math.floor(Date.now() / 1000) + 60
  };
}

async function withContext<T>(fn: (store: SellerConnectionStore) => Promise<T>): Promise<T> {
  const dir = await mkdtemp(join(tmpdir(), 'amazon-mcp-primary-gate-'));
  const store = await SellerConnectionStore.open(
    join(dir, 'seller-connections.enc'),
    new AesGcmEnvelope(KEY)
  );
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
    }, () => fn(store));
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
}

function setPrimarySellerTool() {
  const { server, tools } = makeFakeServer();
  registerAccountTools(server);
  const tool = tools.find(t => t.name === 'set_primary_seller');
  if (!tool) throw new Error('set_primary_seller was not registered');
  return tool;
}

describe('set_primary_seller approval gate', () => {
  it('is registered as a local account-settings op (openWorldHint false)', () => {
    const tool = setPrimarySellerTool();
    expect(tool.config.annotations).toMatchObject({ openWorldHint: false });
  });

  it('rejects without runtime approval and makes no state change', async () => {
    const tool = setPrimarySellerTool();
    await withContext(async store => {
      const spy = vi.spyOn(store, 'setPrimary');
      // No approval grant: the gate must reject before any state can change.
      const result = await tool.handler({ sellerId: 'SELLER_B', approved: true });
      expect(result.isError).toBe(true);
      expect(spy).not.toHaveBeenCalled();
      const family = await store.getFamily('family-1');
      const byId = new Map((family?.connections ?? []).map(c => [c.sellerId, c]));
      expect(byId.get('SELLER_A')?.isPrimary).toBe(true);
      expect(byId.get('SELLER_B')?.isPrimary).toBe(false);
    });
  });

  it('flips the primary account once runtime approval is granted', async () => {
    const tool = setPrimarySellerTool();
    await withContext(async store => {
      const result = await withApprovalGrant(approvalGrant(), () =>
        tool.handler({ sellerId: 'SELLER_B', approved: true })
      );
      expect(result.isError).toBeUndefined();
      const family = await store.getFamily('family-1');
      const byId = new Map((family?.connections ?? []).map(c => [c.sellerId, c]));
      expect(byId.get('SELLER_B')?.isPrimary).toBe(true);
      expect(byId.get('SELLER_A')?.isPrimary).toBe(false);
    });
  });
});
