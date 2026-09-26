import { describe, expect, it, beforeAll, afterAll } from 'vitest';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import type { Server } from 'node:http';
import { startRemoteServer } from '../src/remote/server.js';

const ADMIN_TOKEN = 'test-admin-token-0123456789abcdef';

let dir: string;
let server: Server;
let base: string;

beforeAll(async () => {
  dir = await mkdtemp(join(tmpdir(), 'amazon-mcp-admin-approvals-'));
  server = await startRemoteServer({
    MCP_SERVER_URL: 'http://localhost:0/mcp',
    MCP_HTTP_HOST: '127.0.0.1',
    MCP_HTTP_PORT: '0',
    LWA_CLIENT_ID: 'client',
    LWA_CLIENT_SECRET: 'secret',
    TOKEN_ENCRYPTION_KEY: Buffer.alloc(32, 3).toString('base64'),
    APPROVAL_MODE: 'runtime',
    OWNER_APPROVAL_SECRET: Buffer.alloc(32, 4).toString('base64'),
    OWNER_ADMIN_TOKEN: ADMIN_TOKEN,
    OAUTH_STORE_PATH: join(dir, 'oauth.enc'),
    SELLER_CONNECTIONS_PATH: join(dir, 'connections.enc'),
    ADS_STORE_PATH: join(dir, 'ads.enc'),
    NOTIFICATION_EVENT_STORE_PATH: join(dir, 'events.json'),
    APPROVAL_REPLAY_PATH: join(dir, 'replay.json')
  });
  const address = server.address();
  const port = typeof address === 'object' && address ? address.port : 0;
  base = `http://127.0.0.1:${port}`;
}, 60_000);

afterAll(async () => {
  if (server) await new Promise<void>(resolve => server.close(() => resolve()));
  await rm(dir, { recursive: true, force: true });
});

async function postApprovals(body: unknown, token = ADMIN_TOKEN) {
  const response = await fetch(`${base}/admin/approvals`, {
    method: 'POST',
    headers: {
      'content-type': 'application/json',
      authorization: `Bearer ${token}`
    },
    body: JSON.stringify(body)
  });
  return { status: response.status, json: (await response.json()) as Record<string, any> };
}

describe('/admin/approvals narrowest-scope default', () => {
  it('rejects a scope-less grant request', async () => {
    const { status, json } = await postApprovals({
      toolName: 'feeds.submitJsonListingsFeed',
      sellerId: 'SELLER1'
    });
    expect(status).toBe(400);
    expect(json.error).toBe('scopeId_or_marketplaceId_required');
  });

  it('accepts marketplaceId as the concrete-scope alias', async () => {
    const { status, json } = await postApprovals({
      toolName: 'feeds.submitJsonListingsFeed',
      sellerId: 'SELLER1',
      marketplaceId: 'ATVPDKIKX0DER'
    });
    expect(status).toBe(200);
    expect(json.scopeId).toBe('ATVPDKIKX0DER');
    expect(json.approvalToken).toBeTruthy();
  });

  it('accepts an explicit scopeId', async () => {
    const { status, json } = await postApprovals({
      toolName: 'ads.sp.write',
      sellerId: 'SELLER1',
      scopeId: 'profile-9'
    });
    expect(status).toBe(200);
    expect(json.scopeId).toBe('profile-9');
  });

  it('still rejects a bad admin token', async () => {
    const { status } = await postApprovals(
      { toolName: 't', sellerId: 'S1', scopeId: 'x' },
      'wrong-token'
    );
    expect(status).toBe(401);
  });
});
