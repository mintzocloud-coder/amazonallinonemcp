import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import type { Server } from 'node:http';
import { PersistentOAuthStore } from '../src/auth/persistent-oauth-store.js';
import { startRemoteServer } from '../src/remote/server.js';

/**
 * Exercise the actual HTTP auth middleware, Express routes and MCP transport.
 * The OAuth store is seeded with synthetic credentials: no Amazon requests,
 * external credentials or seller-account mutations are involved.
 */
describe('remote MCP HTTP session tenant isolation', () => {
  let directory: string;
  let server: Server;
  let serverEnv: NodeJS.ProcessEnv;
  let baseUrl: string;
  let sessionId: string;
  let ownerToken: string;
  let refreshedToken: string;
  let otherClientToken: string;
  let otherFamilyToken: string;
  let noScopeToken: string;
  let missingFamilyToken: string;

  beforeAll(async () => {
    directory = await mkdtemp(join(tmpdir(), 'amazon-mcp-http-session-'));
    const key = Buffer.alloc(32, 7);
    const oauthPath = join(directory, 'oauth.enc');
    const store = await PersistentOAuthStore.open(oauthPath, key);
    await store.registerClient({
      client_id: 'client-a',
      redirect_uris: ['http://localhost/callback'],
      client_secret: 'synthetic-client-secret'
    } as any);
    const amazon = {
      accessToken: 'synthetic-amazon-access',
      refreshToken: 'synthetic-amazon-refresh',
      expiresAt: Date.now() + 3_600_000,
      tokenType: 'bearer',
      sellerId: 'SELLER_A',
      marketplaceIds: ['ATVPDKIKX0DER']
    };
    const issue = (clientId: string, familyId: string, scopes = ['mcp:tools']) =>
      store.issue({ clientId, familyId, scopes, amazon });
    ownerToken = (await issue('client-a', 'family-a')).accessToken;
    refreshedToken = (await issue('client-a', 'family-a')).accessToken;
    otherClientToken = (await issue('client-b', 'family-a')).accessToken;
    otherFamilyToken = (await issue('client-a', 'family-b')).accessToken;
    noScopeToken = (await issue('client-a', 'family-a', [])).accessToken;
    // Simulate an older persisted OAuth bearer without familyId. This is
    // intentionally malformed and must not create a random family on use.
    missingFamilyToken = (await issue('legacy-client', 'legacy-family')).accessToken;
    const legacyRecord = store.getAccess(missingFamilyToken);
    if (!legacyRecord) throw new Error('Synthetic legacy token missing');
    delete (legacyRecord as { familyId?: string }).familyId;
    await store.updateAmazon(missingFamilyToken, amazon);

    serverEnv = {
      MCP_SERVER_URL: 'http://localhost:0/mcp',
      MCP_HTTP_HOST: '127.0.0.1',
      MCP_HTTP_PORT: '0',
      LWA_CLIENT_ID: 'synthetic-client',
      LWA_CLIENT_SECRET: 'synthetic-secret',
      ADS_OAUTH_AUTHORIZE_URL: 'not-a-valid-ads-consent-url',
      SELLER_CENTRAL_CONSENT_URL: 'not-a-valid-seller-consent-url',
      TOKEN_ENCRYPTION_KEY: key.toString('base64'),
      APPROVAL_MODE: 'runtime',
      OWNER_APPROVAL_SECRET: Buffer.alloc(32, 8).toString('base64'),
      OWNER_ADMIN_TOKEN: 'test-admin-token-0123456789abcdef',
      OAUTH_STORE_PATH: oauthPath,
      SELLER_CONNECTIONS_PATH: join(directory, 'seller-connections.enc'),
      ADS_STORE_PATH: join(directory, 'ads.enc'),
      CLIENT_PLAN_STORE_PATH: join(directory, 'plans-dir', 'plans.json'),
      NOTIFICATION_EVENT_STORE_PATH: join(directory, 'events.json'),
      APPROVAL_REPLAY_PATH: join(directory, 'replay.json')
    };
    server = await startRemoteServer(serverEnv);
    const address = server.address();
    if (!address || typeof address === 'string') throw new Error('HTTP listener not available');
    baseUrl = `http://127.0.0.1:${address.port}`;

    const response = await post(ownerToken, {
      jsonrpc: '2.0',
      id: 1,
      method: 'initialize',
      params: {
        protocolVersion: '2025-03-26',
        capabilities: {},
        clientInfo: { name: 'http-isolation-test', version: '1.0.0' }
      }
    });
    expect(response.status).toBe(200);
    sessionId = response.headers.get('mcp-session-id') ?? '';
    expect(sessionId).not.toBe('');
    await response.body?.cancel();
  }, 60_000);

  afterAll(async () => {
    if (server) await new Promise<void>(resolve => server.close(() => resolve()));
    if (directory) await rm(directory, { recursive: true, force: true });
  });

  function post(token: string, body: unknown, id?: string) {
    return fetch(`${baseUrl}/mcp`, {
      method: 'POST',
      headers: {
        authorization: `Bearer ${token}`,
        'content-type': 'application/json',
        accept: 'application/json, text/event-stream',
        ...(id ? { 'mcp-session-id': id } : {})
      },
      body: JSON.stringify(body)
    });
  }

  function ping(token: string, id: string) {
    return post(token, { jsonrpc: '2.0', id: 2, method: 'ping' }, id);
  }

  it('allows the same OAuth client/family after bearer rotation', async () => {
    const response = await ping(refreshedToken, sessionId);
    expect(response.status).toBe(200);
    await response.body?.cancel();
  });

  it('rejects another client and another family with the same invalid-session result', async () => {
    const unknown = await ping(ownerToken, 'nonexistent-session');
    expect(unknown.status).toBe(400);
    const unknownBody = await unknown.json();

    for (const token of [otherClientToken, otherFamilyToken]) {
      const response = await ping(token, sessionId);
      expect(response.status).toBe(400);
      expect(await response.json()).toEqual(unknownBody);
    }
  });

  it('rejects cross-tenant GET and DELETE transport access', async () => {
    for (const method of ['GET', 'DELETE']) {
      const response = await fetch(`${baseUrl}/mcp`, {
        method,
        headers: {
          authorization: `Bearer ${otherClientToken}`,
          'mcp-session-id': sessionId,
          accept: 'application/json, text/event-stream'
        }
      });
      expect(response.status).toBe(400);
      expect(await response.text()).toBe('Invalid MCP session');
    }
  });

  it('fails closed for a bearer missing its stable seller family', async () => {
    const response = await post(missingFamilyToken, {
      jsonrpc: '2.0', id: 9, method: 'initialize',
      params: {
        protocolVersion: '2025-03-26', capabilities: {},
        clientInfo: { name: 'legacy-family-test', version: '1.0.0' }
      }
    });
    expect(response.status).toBe(401);
    expect(await response.json()).toEqual({ error: 'session_family_missing_reauthorize' });
  });

  it('rejects a bearer without mcp:tools before accessing a session', async () => {
    const response = await ping(noScopeToken, sessionId);
    expect(response.status).toBe(403);
    await response.body?.cancel();
  });

  it('invalidates prior transport sessions after a listener restart and permits reinitialization', async () => {
    const staleSessionId = sessionId;
    await new Promise<void>(resolve => server.close(() => resolve()));
    server = await startRemoteServer(serverEnv);
    const address = server.address();
    if (!address || typeof address === 'string') throw new Error('Restarted listener unavailable');
    baseUrl = `http://127.0.0.1:${address.port}`;

    const stale = await ping(ownerToken, staleSessionId);
    expect(stale.status).toBe(400);
    expect((await stale.json()).error.message).toBe('Missing or invalid MCP session');

    const initialized = await post(ownerToken, {
      jsonrpc: '2.0',
      id: 3,
      method: 'initialize',
      params: {
        protocolVersion: '2025-03-26',
        capabilities: {},
        clientInfo: { name: 'restart-test', version: '1.0.0' }
      }
    });
    expect(initialized.status).toBe(200);
    const freshSessionId = initialized.headers.get('mcp-session-id') ?? '';
    expect(freshSessionId).not.toBe('');
    expect(freshSessionId).not.toBe(staleSessionId);
    await initialized.body?.cancel();

    const freshPing = await ping(ownerToken, freshSessionId);
    expect(freshPing.status).toBe(200);
    await freshPing.body?.cancel();
    sessionId = freshSessionId;
  }, 60_000);

  it('does not reflect account-selection failures or connected seller IDs in MCP errors', async () => {
    const marker = 'untrusted-secret-marker';
    const response = await post(ownerToken, {
      jsonrpc: '2.0', id: 17, method: 'tools/call',
      params: { name: 'accounts.listConnectedSellers', arguments: { sellerId: marker } }
    });
    expect(response.status).toBe(500);
    const body = await response.text();
    expect(JSON.parse(body)).toEqual({
      jsonrpc: '2.0',
      error: { code: -32603, message: 'Internal server error' },
      id: null
    });
    expect(body).not.toContain(marker);
    expect(body).not.toContain('SELLER_A');
  });

  it('sanitizes Seller Central add-account consent errors', async () => {
    const response = await fetch(`${baseUrl}/oauth/amazon/add-account`, {
      headers: { authorization: `Bearer ${ownerToken}` }
    });
    expect(response.status).toBe(500);
    expect(await response.json()).toEqual({ error: 'internal_server_error' });
  });

  it('sanitizes Amazon Ads linking errors', async () => {
    const response = await fetch(`${baseUrl}/ads/link?region=na`, {
      headers: { authorization: `Bearer ${ownerToken}` }
    });
    expect(response.status).toBe(500);
    expect(await response.json()).toEqual({ error: 'internal_server_error' });
  });

  it('redacts unexpected asynchronous admin storage failures', async () => {
    // Replace the isolated plan directory with a regular file so a plan
    // update fails with ENOTDIR. Express must not emit its default stack page.
    const planDir = join(directory, 'plans-dir');
    await rm(planDir, { recursive: true, force: true });
    await writeFile(planDir, 'blocked-plan-directory');
    const response = await fetch(`${baseUrl}/admin/clients/client-a/plan`, {
      method: 'POST',
      headers: {
        authorization: 'Bearer test-admin-token-0123456789abcdef',
        'content-type': 'application/json'
      },
      body: JSON.stringify({ plan: 'free' })
    });
    expect(response.status).toBe(500);
    const body = await response.text();
    expect(JSON.parse(body)).toEqual({ error: 'internal_server_error' });
    expect(body).not.toContain('ENOTDIR');
    expect(body).not.toContain(planDir);
  });
});
