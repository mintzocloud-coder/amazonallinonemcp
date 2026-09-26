import { endpointForMarketplace } from './marketplaces.js';
import { OperationRateLimiter } from './rate-limiter.js';
import type { OperationDescriptor } from './types.js';
import type { AccessTokenProvider } from '../auth/lwa.js';

export class AmazonHttpError extends Error {
  constructor(message: string, readonly status: number, readonly retryable: boolean, readonly body?: unknown) {
    super(message);
  }
}

export class AmazonClient {
  constructor(
    private readonly tokenManager: AccessTokenProvider,
    private readonly limiter = new OperationRateLimiter()
  ) {}

  async request<T>(operation: OperationDescriptor, marketplaceId: string, init: {
    query?: Record<string, string | number | boolean | undefined>;
    body?: unknown;
    headers?: Record<string, string>;
    retries?: number;
  } = {}): Promise<T> {
    const endpoint = endpointForMarketplace(marketplaceId);
    const url = new URL(operation.path, endpoint);
    for (const [k, v] of Object.entries(init.query ?? {})) {
      if (v !== undefined) url.searchParams.set(k, String(v));
    }

    const retries = init.retries ?? 4;
    let refreshed = false;

    for (let attempt = 0; attempt <= retries; attempt++) {
      await this.limiter.acquire(operation.id, {
        rate: operation.defaultRatePerSecond,
        burst: operation.defaultBurst
      });

      const token = await this.tokenManager.getAccessToken();
      const response = await fetch(url, {
        method: operation.method,
        headers: {
          'content-type': 'application/json',
          'user-agent': 'amazonallinonemcp/0.1.0 (Language=TypeScript)',
          'x-amz-access-token': token,
          ...init.headers
        },
        body: init.body === undefined ? undefined : JSON.stringify(init.body)
      });

      this.limiter.observe(operation.id, response.headers.get('x-amzn-ratelimit-limit'), {
        rate: operation.defaultRatePerSecond,
        burst: operation.defaultBurst
      });

      if (response.status === 401 && !refreshed) {
        this.tokenManager.clear();
        refreshed = true;
        continue;
      }

      if (response.ok) {
        if (response.status === 204) return undefined as T;
        const text = await response.text();
        return (text ? JSON.parse(text) : undefined) as T;
      }

      const raw = await response.text();
      let body: unknown = raw;
      try { body = raw ? JSON.parse(raw) : undefined; } catch {}
      const retryable = response.status === 429 || response.status >= 500;
      if (!retryable || attempt === retries) {
        throw new AmazonHttpError(`Amazon API ${response.status}`, response.status, retryable, body);
      }

      const retryAfter = Number(response.headers.get('retry-after'));
      const delay = Number.isFinite(retryAfter) && retryAfter > 0
        ? retryAfter * 1000
        : Math.min(30_000, 500 * 2 ** attempt + Math.floor(Math.random() * 250));
      await new Promise(r => setTimeout(r, delay));
    }
    throw new Error('unreachable');
  }
}
