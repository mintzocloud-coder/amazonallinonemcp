import { describe, expect, it, vi, afterEach } from 'vitest';
import { AdsOfficialMcpClient } from '../src/ads/official-mcp.js';

const realFetch = globalThis.fetch;
afterEach(() => {
  globalThis.fetch = realFetch;
});

const tokenProvider = {
  getAccessToken: async () => 'token',
  clear: () => {}
};

function jsonResponse(payload: unknown, status = 200) {
  return new Response(JSON.stringify(payload), {
    status,
    headers: { 'content-type': 'application/json' }
  });
}

describe('AdsOfficialMcpClient rate limiting', () => {
  it('acquires and observes the seller-partitioned limiter with the session sellerId', async () => {
    const limiter = {
      acquire: vi.fn().mockResolvedValue(undefined),
      observe: vi.fn()
    };
    const fetchMock = vi.fn(async () => jsonResponse({ result: { ok: true } }));
    globalThis.fetch = fetchMock as any;

    const client = new AdsOfficialMcpClient(
      tokenProvider as any,
      'client-id',
      'https://ads-mcp.example.test',
      limiter as any,
      'SELLER1'
    );
    const result = await client.callTool('account_management-query_advertiser_account', {});

    expect(result).toEqual({ ok: true });
    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(limiter.acquire).toHaveBeenCalledTimes(1);
    expect(limiter.acquire).toHaveBeenCalledWith(
      'SELLER1',
      expect.stringContaining('ads.official-mcp'),
      expect.anything()
    );
    expect(limiter.observe).toHaveBeenCalledTimes(1);
    expect(limiter.observe).toHaveBeenCalledWith(
      'SELLER1',
      expect.stringContaining('ads.official-mcp'),
      null,
      expect.anything()
    );
  });

  it('observes the retried response after a 401 token refresh', async () => {
    const limiter = {
      acquire: vi.fn().mockResolvedValue(undefined),
      observe: vi.fn()
    };
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(jsonResponse({ error: 'expired' }, 401))
      .mockResolvedValueOnce(jsonResponse({ result: { ok: true } }));
    globalThis.fetch = fetchMock as any;

    const client = new AdsOfficialMcpClient(
      tokenProvider as any,
      'client-id',
      'https://ads-mcp.example.test',
      limiter as any,
      'SELLER2'
    );
    await client.callTool('account_management-query_advertiser_account', {});

    expect(fetchMock).toHaveBeenCalledTimes(2);
    expect(limiter.acquire).toHaveBeenCalledWith('SELLER2', expect.anything(), expect.anything());
    expect(limiter.observe).toHaveBeenCalledTimes(2);
    for (const call of limiter.observe.mock.calls) {
      expect(call[0]).toBe('SELLER2');
    }
  });

  it('uses standard MCP JSON-RPC tools/call transport with the official auth headers', async () => {
    const fetchMock = vi.fn(async () => jsonResponse({ result: { ok: true } }));
    globalThis.fetch = fetchMock as any;

    const client = new AdsOfficialMcpClient(
      tokenProvider as any,
      'client-id-123',
      'https://advertising-ai.amazon.com/mcp'
    );
    await client.callTool('some_namespace-tool_name', { a: 1 });

    const calls = fetchMock.mock.calls as any[];
    const [url, init] = calls[0];
    // Single endpoint — NOT an invented /mcp/{tool} path.
    expect(url).toBe('https://advertising-ai.amazon.com/mcp');
    expect(init.method).toBe('POST');
    expect(init.headers['authorization']).toBe('Bearer token');
    expect(init.headers['amazon-ads-clientid']).toBe('client-id-123');
    expect(init.headers['accept']).toBe('application/json, text/event-stream');
    const body = JSON.parse(init.body);
    expect(body.jsonrpc).toBe('2.0');
    expect(body.method).toBe('tools/call');
    expect(body.params.name).toBe('some_namespace-tool_name');
    expect(body.params.arguments).toEqual({ a: 1 });
  });

  it('surfaces JSON-RPC errors from the server', async () => {
    const fetchMock = vi.fn(async () =>
      jsonResponse({ jsonrpc: '2.0', error: { code: -32601, message: 'Method not found' } })
    );
    globalThis.fetch = fetchMock as any;

    const client = new AdsOfficialMcpClient(
      tokenProvider as any,
      'client-id',
      'https://ads-mcp.example.test'
    );
    await expect(client.callTool('bogus_tool', {})).rejects.toThrow('JSON-RPC error');
  });

  it('defaults to the NA regional endpoint when no base URL is given', async () => {
    const fetchMock = vi.fn(async () => jsonResponse({ result: {} }));
    globalThis.fetch = fetchMock as any;

    const client = new AdsOfficialMcpClient(tokenProvider as any, 'client-id');
    await client.callTool('x_tool', {});

    const calls = fetchMock.mock.calls as any[];
    const [url] = calls[0];
    expect(url).toBe('https://advertising-ai.amazon.com/mcp');
  });
});
