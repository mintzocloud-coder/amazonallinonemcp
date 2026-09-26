import type { AccessTokenProvider } from '../auth/lwa.js';
import { sharedOperationRateLimiter, type RateLimiter } from '../core/rate-limiter.js';

/**
 * Generic JSON-RPC client for the OFFICIAL Amazon Ads MCP server
 * (open beta, announced 2026-02-02).
 *
 * Verified transport facts (multiple independent sources, including
 * browser-verified notes against Amazon's Ads MCP docs):
 * - Regional endpoints, NOT region-agnostic:
 *     NA: https://advertising-ai.amazon.com/mcp
 *     EU: https://advertising-ai-eu.amazon.com/mcp
 *     FE: https://advertising-ai-fe.amazon.com/mcp
 * - Streamable-HTTP transport: a single endpoint that accepts standard
 *   MCP JSON-RPC 2.0 `tools/call` POSTs with
 *   `Accept: application/json, text/event-stream`.
 * - Auth headers: `Authorization: Bearer <LwA access token>` plus
 *   `Amazon-Ads-ClientId: <client_id>`.
 *
 * IMPORTANT — what is NOT verified: the exact server-side tool names and
 * their argument schemas. Amazon's MCP docs are JS-rendered and the tool
 * surface is open-beta (volatile). Tool names follow a namespaced
 * convention (e.g. `account_management-*`, `campaign_management-*`), but no
 * authoritative tool catalog could be pinned from here. Never hard-code
 * guessed tool names in this client — callers must pass names that were
 * verified against the live server's `tools/list` output, and any tool
 * wiring must be re-enabled deliberately (see register-ads.ts).
 */
type AdsMcpRegion = 'na' | 'eu' | 'fe';

const ADS_MCP_ENDPOINTS: Record<AdsMcpRegion, string> = {
  na: 'https://advertising-ai.amazon.com/mcp',
  eu: 'https://advertising-ai-eu.amazon.com/mcp',
  fe: 'https://advertising-ai-fe.amazon.com/mcp'
};

const OFFICIAL_MCP_OPERATION_ID = 'ads.official-mcp';
const OFFICIAL_MCP_LIMIT = { rate: 1, burst: 5 };

function resolveBaseUrl(explicit: string | undefined): string {
  if (explicit) return explicit;
  const region = (process.env.ADS_MCP_REGION || 'na').toLowerCase();
  return (
    ADS_MCP_ENDPOINTS[region as AdsMcpRegion] ?? ADS_MCP_ENDPOINTS.na
  );
}

export class AdsOfficialMcpScopeError extends Error {}

export class AdsOfficialMcpClient {
  private readonly baseUrl: string;

  constructor(
    private readonly tokenProvider: AccessTokenProvider,
    private readonly clientId: string,
    explicitBaseUrl?: string,
    // Seller-partitioned limiter shared with AdsClient: the sellerId
    // partitions the bucket so one seller's usage never eats another's.
    private readonly limiter: RateLimiter = sharedOperationRateLimiter,
    private readonly sellerId = 'grantless'
  ) {
    this.baseUrl = resolveBaseUrl(explicitBaseUrl);
  }

  /**
   * Call a tool on the official Ads MCP server using standard MCP
   * JSON-RPC `tools/call`. `toolName` must be a namespaced tool name
   * verified against the server's own `tools/list` output — this client
   * deliberately ships no hard-coded tool names.
   */
  async callTool(toolName: string, args: Record<string, unknown> = {}): Promise<unknown> {
    const operationId = `${OFFICIAL_MCP_OPERATION_ID}.${toolName}`;
    await this.limiter.acquire(this.sellerId, operationId, OFFICIAL_MCP_LIMIT);

    const body = JSON.stringify({
      jsonrpc: '2.0',
      id: `${Date.now()}-${Math.floor(Math.random() * 1e6)}`,
      method: 'tools/call',
      params: { name: toolName, arguments: args }
    });

    const send = async (token: string) => {
      const response = await fetch(this.baseUrl, {
        method: 'POST',
        headers: {
          authorization: `Bearer ${token}`,
          'content-type': 'application/json',
          accept: 'application/json, text/event-stream',
          'amazon-ads-clientid': this.clientId
        },
        body
      });
      await this.limiter.observe(
        this.sellerId,
        operationId,
        response.headers.get('x-amzn-ratelimit-limit'),
        OFFICIAL_MCP_LIMIT
      );
      return response;
    };

    const token = await this.tokenProvider.getAccessToken();
    let response = await send(token);

    if (response.status === 401) {
      this.tokenProvider.clear();
      const refreshed = await this.tokenProvider.getAccessToken();
      response = await send(refreshed);
    }

    const raw = await response.text();
    let payload: unknown = raw;
    try { payload = raw ? JSON.parse(raw) : undefined; } catch {}

    if (!response.ok) {
      throw new Error(
        `Amazon Ads MCP ${toolName} failed with ${response.status}: ` +
        (typeof payload === 'string' ? payload : JSON.stringify(payload))
      );
    }

    // Unwrap JSON-RPC: a tools/call result carries { result: {...} };
    // an error response carries { error: {...} }.
    if (payload && typeof payload === 'object') {
      const rpc = payload as { result?: unknown; error?: unknown };
      if (rpc.error !== undefined) {
        throw new Error(
          `Amazon Ads MCP ${toolName} JSON-RPC error: ${JSON.stringify(rpc.error)}`
        );
      }
      if (rpc.result !== undefined) return rpc.result;
    }
    return payload;
  }
}
