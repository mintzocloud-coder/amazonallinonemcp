import { endpointForMarketplace } from './marketplaces.js';
import { sharedOperationRateLimiter, type RateLimiter } from './rate-limiter.js';
import { digest, newActionId, type AuditStore } from './audit.js';
import type {
  IdempotencyStore,
  MutationIdempotencyRecord
} from './idempotency.js';
import type { OperationDescriptor } from './types.js';
import type { AccessTokenProvider } from '../auth/lwa.js';
import { recordApiResult } from '../observability/metrics.js';
import { fetchWithTimeout } from './fetch-timeout.js';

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

export class MarketplaceScopeError extends Error {}
export class AmazonHeaderScopeError extends Error {}
export class DuplicateMutationError extends Error {}
export class AmbiguousMutationError extends Error {}

export interface AmazonClientAuditContext {
  store: AuditStore;
  sellerId: string;
}

export interface AmazonClientScope {
  allowedMarketplaceIds: readonly string[];
}

export interface MutationIdempotencyContext {
  store: IdempotencyStore;
  sellerId: string;
  windowMs: number;
}

export class AmazonClient {
  constructor(
    private readonly tokenManager: AccessTokenProvider,
    private readonly limiter:RateLimiter = sharedOperationRateLimiter,
    private readonly audit?: AmazonClientAuditContext,
    private readonly scope?: AmazonClientScope,
    private readonly idempotency?: MutationIdempotencyContext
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

    // Caller-supplied headers must never replace the authenticated SP-API identity.
    // Header names are case-insensitive, including in custom header maps.
    const protectedHeaders = new Set(['x-amz-access-token', 'authorization', 'host']);
    for (const name of Object.keys(init.headers ?? {})) {
      if (protectedHeaders.has(name.toLowerCase())) {
        throw new AmazonHeaderScopeError(
          `SP-API request header ${name} cannot override authenticated transport headers`
        );
      }
    }

    const actionId = newActionId();
    const requestDigest = digest({
      method: operation.method,
      path: operation.path,
      query: init.query,
      body: init.body,
      headers: init.headers
    });

    const mutation =
      operation.risk !== 'read' &&
      init.query?.mode !== 'VALIDATION_PREVIEW';

    const mutationKey =
      mutation && this.idempotency
        ? digest({
            sellerId: this.idempotency.sellerId,
            operationId: operation.id,
            marketplaceId,
            requestDigest
          })
        : undefined;

    if (mutationKey && this.idempotency) {
      const previous = await this.idempotency.store.get(mutationKey) as
        | MutationIdempotencyRecord
        | undefined;

      if (previous && previous.expiresAt > Date.now()) {
        recordApiResult('spapi', operation.id, 'duplicate');
        throw new DuplicateMutationError(
          previous.state === 'ambiguous'
            ? 'Identical mutation is blocked because a previous attempt has an unknown outcome; read back Amazon state before retrying'
            : previous.state === 'inflight'
              ? 'Identical mutation is already in progress on another request'
              : 'Identical mutation already completed within the idempotency window'
        );
      }
    }

    await this.auditRecord(operation, {
      actionId,
      marketplaceId,
      status: 'planned',
      requestDigest
    });

    const endpoint = endpointForMarketplace(marketplaceId);
    const url = new URL(operation.path, endpoint);
    for (const [key, value] of Object.entries(init.query ?? {})) {
      if (value !== undefined) url.searchParams.set(key, String(value));
    }

    const retries = init.retries ?? 4;
    let refreshed = false;
    let mutationReserved=false;

    for (let attempt = 0; attempt <= retries; attempt++) {
      await this.limiter.acquire(this.limitSellerId(), operation.id, {
        rate: operation.defaultRatePerSecond,
        burst: operation.defaultBurst
      });

      const token = await this.tokenManager.getAccessToken();
      if(
        mutationKey &&
        this.idempotency &&
        !mutationReserved &&
        this.idempotency.store.reserve
      ){
        const reserved=await this.idempotency.store.reserve(
          mutationKey,
          {
            state:'inflight',
            expiresAt:Date.now()+this.idempotency.windowMs
          } satisfies MutationIdempotencyRecord
        );
        if(!reserved){
          recordApiResult('spapi',operation.id,'duplicate');
          throw new DuplicateMutationError(
            'Identical mutation is already in progress or was completed by another request'
          );
        }
        mutationReserved=true;
      }
      let response: Response;

      try {
        response = await fetchWithTimeout(url, {
          method: operation.method,
          headers: {
            'content-type': 'application/json',
            'user-agent': 'amazonallinonemcp/0.2.0 (Language=TypeScript)',
            'x-amz-access-token': token,
            ...init.headers
          },
          body: init.body === undefined ? undefined : JSON.stringify(init.body)
        });
      } catch (error) {
        const retrySafe = !mutation && this.retrySafe(operation);
        if (retrySafe && attempt < retries) {
          recordApiResult('spapi', operation.id, 'retry');
          await this.backoff(attempt);
          continue;
        }

        if (mutationKey) {
          await this.markMutation(
            mutationKey,
            'ambiguous',
            undefined,
            error instanceof Error ? error.message : String(error)
          );
        }

        await this.auditRecord(operation, {
          actionId,
          marketplaceId,
          status: 'failed',
          requestDigest,
          attempts: attempt + 1,
          error: 'Network failure before a definitive Amazon response'
        });

        if (mutation) {
          recordApiResult('spapi', operation.id, 'ambiguous');
          throw new AmbiguousMutationError(
            mutationKey
              ? 'Amazon mutation outcome is unknown after a network failure; the identical mutation is blocked until read-back/verification'
              : 'Amazon mutation outcome is unknown after a network failure and was not retried'
          );
        }
        throw error;
      }

      await this.limiter.observe(
        this.limitSellerId(),
        operation.id,
        response.headers.get('x-amzn-ratelimit-limit'),
        {
          rate: operation.defaultRatePerSecond,
          burst: operation.defaultBurst
        }
      );

      if (response.status === 401 && !refreshed && attempt < retries) {
        recordApiResult('spapi', operation.id, 'retry');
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

        const responseDigest = digest(result);

        if (mutationKey) {
          await this.markMutation(mutationKey, 'completed', responseDigest);
        }

        await this.auditRecord(operation, {
          actionId,
          marketplaceId,
          status: 'executed',
          requestDigest,
          responseDigest,
          amazonRequestId: response.headers.get('x-amzn-requestid') ?? undefined,
          httpStatus: response.status,
          attempts: attempt + 1
        });
        recordApiResult('spapi', operation.id, 'success');
        return result;
      }

      const raw = await response.text();
      let body: unknown = raw;
      try {
        body = raw ? JSON.parse(raw) : undefined;
      } catch {
        // Keep the raw text error body.
      }

      const throttled = response.status === 429;
      const serverError = response.status >= 500;
      // Never replay writes after an uncertain server result. A 429 is a
      // definitive rejection, but we still require a fresh owner-approved
      // request instead of silently replaying a mutation.
      const retryable = !mutation && (throttled || (serverError && this.retrySafe(operation)));

      if (!retryable || attempt === retries) {
        if (mutationKey && serverError) {
          await this.markMutation(
            mutationKey,
            'ambiguous',
            undefined,
            `Amazon API ${response.status}`
          );
        }
        if(mutationKey&&!serverError){
          await this.releaseMutation(mutationKey);
        }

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

        if (mutation && serverError) {
          recordApiResult('spapi', operation.id, 'ambiguous');
          throw new AmbiguousMutationError(
            mutationKey
              ? `Amazon API ${response.status}; mutation outcome is unknown and the identical mutation is blocked until read-back/verification`
              : `Amazon API ${response.status}; mutation outcome is unknown and was not retried`
          );
        }

        recordApiResult('spapi', operation.id, 'failure');
        throw new AmazonHttpError(
          `Amazon API ${response.status}`,
          response.status,
          retryable,
          body
        );
      }

      recordApiResult('spapi', operation.id, 'retry');
      const retryAfter = Number(response.headers.get('retry-after'));
      if (Number.isFinite(retryAfter) && retryAfter > 0) {
        await new Promise(resolve => setTimeout(resolve, retryAfter * 1000));
      } else {
        await this.backoff(attempt);
      }
    }

    throw new Error('unreachable');
  }

  private retrySafe(operation: OperationDescriptor): boolean {
    return operation.risk === 'read';
  }

  private limitSellerId():string {
    return this.audit?.sellerId ??
      this.idempotency?.sellerId ??
      'grantless';
  }

  private async backoff(attempt: number): Promise<void> {
    const delay = Math.min(
      30_000,
      500 * 2 ** attempt + Math.floor(Math.random() * 250)
    );
    await new Promise(resolve => setTimeout(resolve, delay));
  }

  private async releaseMutation(key:string):Promise<void> {
    if(!this.idempotency?.store.delete)return;
    await this.idempotency.store.delete(key);
  }

  private async markMutation(
    key: string,
    state: MutationIdempotencyRecord['state'],
    responseDigest?: string,
    error?: string
  ): Promise<void> {
    if (!this.idempotency) return;

    await this.idempotency.store.set(key, {
      state,
      expiresAt: Date.now() + this.idempotency.windowMs,
      responseDigest,
      error
    } satisfies MutationIdempotencyRecord);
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
