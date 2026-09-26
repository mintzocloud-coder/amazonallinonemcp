import { endpointForMarketplace } from './marketplaces.js';
import { OperationRateLimiter } from './rate-limiter.js';
import { digest, newActionId, type AuditStore } from './audit.js';
import type { OperationDescriptor } from './types.js';
import type { AccessTokenProvider } from '../auth/lwa.js';

export class AmazonHttpError extends Error {
  constructor(
    message: string,
    readonly status: number,
    readonly retryable: boolean,
    readonly body?: unknown
  ) {
    super(message);
  }
}

export interface AmazonClientAuditContext {
  store: AuditStore;
  sellerId: string;
}

export interface AmazonClientScope {
  allowedMarketplaceIds: readonly string[];
}

export class MarketplaceScopeError extends Error {}

export class AmazonClient {
  constructor(
    private readonly tokenManager: AccessTokenProvider,
    private readonly limiter = new OperationRateLimiter(),
    private readonly audit?: AmazonClientAuditContext,
    private readonly scope?: AmazonClientScope
  ) {}

  async request<T>(operation: OperationDescriptor, marketplaceId: string, init: {
    query?: Record<string, string | number | boolean | undefined>;
    body?: unknown;
    headers?: Record<string, string>;
    retries?: number;
  } = {}): Promise<T> {
    if (
      this.scope &&
      !this.scope.allowedMarketplaceIds.includes(marketplaceId)
    ) {
      throw new MarketplaceScopeError(
        `Marketplace ${marketplaceId} is not authorized for this authenticated seller session`
      );
    }

    const actionId = newActionId();
    const requestDigest = digest({
      method: operation.method,
      path: operation.path,
      query: init.query,
      body: init.body
    });

    await this.auditRecord(operation, {
      actionId,
      marketplaceId,
      status: 'planned',
      requestDigest
    });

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
          'user-agent': 'amazonallinonemcp/0.2.0 (Language=TypeScript)',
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
        let result: T;
        if (response.status === 204) {
          result = undefined as T;
        } else {
          const text = await response.text();
          result = (text ? JSON.parse(text) : undefined) as T;
        }

        await this.auditRecord(operation, {
          actionId,
          marketplaceId,
          status: 'executed',
          requestDigest,
          responseDigest: digest(result),
          amazonRequestId: response.headers.get('x-amzn-requestid') ?? undefined,
          httpStatus: response.status,
          attempts: attempt + 1
        });
        return result;
      }

      const raw = await response.text();
      let body: unknown = raw;
      try { body = raw ? JSON.parse(raw) : undefined; } catch {}

      const throttled = response.status === 429;
      const serverError = response.status >= 500;
      const serverRetrySafe =
        operation.risk === 'read' ||
        operation.method === 'GET' ||
        operation.method === 'PUT' ||
        operation.method === 'DELETE';
      const retryable = throttled || (serverError && serverRetrySafe);

      if (!retryable || attempt === retries) {
        await this.auditRecord(operation, {
          actionId,
          marketplaceId,
          status: 'failed',
          requestDigest,
          amazonRequestId: response.headers.get('x-amzn-requestid') ?? undefined,
          httpStatus: response.status,
          attempts: attempt + 1,
          error: `Amazon API ${response.status}`
        });
        const ambiguousMutation =
          serverError &&
          operation.risk !== 'read' &&
          !serverRetrySafe;

        throw new AmazonHttpError(
          ambiguousMutation
            ? `Amazon API ${response.status}; mutation outcome is unknown and was not retried`
            : `Amazon API ${response.status}`,
          response.status,
          retryable,
          body
        );
      }

      const retryAfter = Number(response.headers.get('retry-after'));
      const delay = Number.isFinite(retryAfter) && retryAfter > 0
        ? retryAfter * 1000
        : Math.min(30_000, 500 * 2 ** attempt + Math.floor(Math.random() * 250));
      await new Promise(r => setTimeout(r, delay));
    }

    throw new Error('unreachable');
  }

  private async auditRecord(
    operation: OperationDescriptor,
    partial: {
      actionId: string;
      marketplaceId: string;
      status: 'planned' | 'executed' | 'failed';
      requestDigest?: string;
      responseDigest?: string;
      amazonRequestId?: string;
      httpStatus?: number;
      attempts?: number;
      error?: string;
    }
  ): Promise<void> {
    if (!this.audit) return;

    try {
      await this.audit.store.append({
        actionId: partial.actionId,
        operationId: operation.id,
        sellerId: this.audit.sellerId,
        marketplaceId: partial.marketplaceId,
        risk: operation.risk,
        status: partial.status,
        at: new Date().toISOString(),
        requestDigest: partial.requestDigest,
        responseDigest: partial.responseDigest,
        amazonRequestId: partial.amazonRequestId,
        httpStatus: partial.httpStatus,
        attempts: partial.attempts,
        error: partial.error
      });
    } catch (error) {
      if (operation.risk !== 'read') throw error;
    }
  }
}
