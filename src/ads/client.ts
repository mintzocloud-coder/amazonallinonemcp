import { digest, newActionId, type AuditStore } from '../core/audit.js';
import { sharedOperationRateLimiter, type RateLimiter } from '../core/rate-limiter.js';
import type { RiskLevel } from '../core/types.js';
import type { IdempotencyStore, MutationIdempotencyRecord } from '../core/idempotency.js';
import type { AccessTokenProvider } from '../auth/lwa.js';
import type { AdsProfile, AdsRegion } from './context.js';
import { recordApiResult } from '../observability/metrics.js';
import { fetchWithTimeout } from '../core/fetch-timeout.js';

export interface AdsOperation {
  id: string;
  method: 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE';
  path: string;
  risk: RiskLevel;
  defaultRatePerSecond: number;
  defaultBurst: number;
}

export interface AdsAuditContext {
  store: AuditStore;
  sellerId: string;
}

export interface AdsIdempotencyContext {
  store: IdempotencyStore;
  sellerId: string;
  windowMs: number;
}

export class AdsProfileScopeError extends Error {}
export class AdsAmbiguousMutationError extends Error {}
export class AdsDuplicateMutationError extends Error {}

export const ADS_API_ENDPOINTS: Record<AdsRegion, string> = {
  na: 'https://advertising-api.amazon.com',
  eu: 'https://advertising-api-eu.amazon.com',
  fe: 'https://advertising-api-fe.amazon.com'
};

export const LIST_PROFILES: AdsOperation = {
  id: 'ads.profiles.list.v2',
  method: 'GET',
  path: '/v2/profiles',
  risk: 'read',
  defaultRatePerSecond: 1,
  defaultBurst: 5
};

export class AdsClient {
  constructor(
    private readonly tokenProvider: AccessTokenProvider,
    private readonly clientId: string,
    private readonly region: AdsRegion,
    private readonly profiles: readonly AdsProfile[],
    private readonly limiter:RateLimiter = sharedOperationRateLimiter,
    private readonly audit?: AdsAuditContext,
    private readonly idempotency?: AdsIdempotencyContext
  ) {}

  async listProfiles<T = AdsProfile[]>(): Promise<T> {
    return this.request<T>(LIST_PROFILES, undefined);
  }

  async request<T>(
    operation: AdsOperation,
    profileId: string | undefined,
    init: {
      query?: Record<string, string | number | boolean | undefined>;
      body?: unknown;
      headers?: Record<string, string>;
      retries?: number;
      headerMode?: 'legacy' | 'unified';
      accountId?: string;
    } = {}
  ): Promise<T> {
    if (profileId && !this.profiles.some(p => p.profileId === profileId)) {
      throw new AdsProfileScopeError(
        `Ads profile ${profileId} is not linked to this authenticated seller session`
      );
    }

    // Never let a tool-provided header override the authenticated Ads identity.
    // HTTP header names are case-insensitive, including in custom header maps.
    const protectedHeaders = new Set([
      'authorization',
      'amazon-advertising-api-scope',
      'amazon-advertising-api-clientid',
      'amazon-ads-clientid',
      'amazon-ads-accountid'
    ]);
    for (const name of Object.keys(init.headers ?? {})) {
      if (protectedHeaders.has(name.toLowerCase())) {
        throw new AdsProfileScopeError(`Ads request header ${name} cannot override the authenticated account context`);
      }
    }

    const actionId = newActionId();
    const requestDigest = digest({
      method: operation.method,
      path: operation.path,
      profileId,
      query: init.query,
      body: init.body,
      accountId: init.accountId,
      headerMode: init.headerMode,
      headers: init.headers
    });

    const mutation = operation.risk !== 'read';
    const mutationKey =
      mutation && this.idempotency
        ? digest({
            sellerId: this.idempotency.sellerId,
            operationId: operation.id,
            profileId,
            requestDigest
          })
        : undefined;

    if (mutationKey && this.idempotency) {
      const previous = await this.idempotency.store.get(mutationKey) as
        | MutationIdempotencyRecord
        | undefined;
      if (previous && previous.expiresAt > Date.now()) {
        recordApiResult('ads', operation.id, 'duplicate');
        throw new AdsDuplicateMutationError(
          previous.state === 'ambiguous'
            ? 'Identical Ads mutation is blocked because a previous attempt has unknown outcome'
            : previous.state === 'inflight'
              ? 'Identical Ads mutation is already in progress on another request'
              : 'Identical Ads mutation already completed within the idempotency window'
        );
      }
    }

    await this.auditRecord(operation, {
      actionId,
      profileId,
      status: 'planned',
      requestDigest
    });

    const url = new URL(operation.path, ADS_API_ENDPOINTS[this.region]);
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

      const token = await this.tokenProvider.getAccessToken();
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
          recordApiResult('ads',operation.id,'duplicate');
          throw new AdsDuplicateMutationError(
            'Identical Ads mutation is already in progress or was completed by another request'
          );
        }
        mutationReserved=true;
      }
      let response: Response;
      try {
        response = await fetchWithTimeout(url, {
          method: operation.method,
          headers: {
            authorization: `Bearer ${token}`,
            'content-type': 'application/json',
            ...(init.headerMode === 'unified'
              ? { 'amazon-ads-clientid': this.clientId }
              : { 'amazon-advertising-api-clientid': this.clientId }),
            ...(profileId
              ? { 'amazon-advertising-api-scope': profileId }
              : {}),
            ...(init.accountId
              ? { 'amazon-ads-accountid': init.accountId }
              : {}),
            ...init.headers
          },
          body: init.body === undefined ? undefined : JSON.stringify(init.body)
        });
      } catch (error) {
        if (!mutation && attempt < retries) {
          recordApiResult('ads', operation.id, 'retry');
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
          profileId,
          status: 'failed',
          requestDigest,
          attempts: attempt + 1,
          error: 'Network failure before a definitive Amazon Ads response'
        });
        if (mutation) {
          recordApiResult('ads', operation.id, 'ambiguous');
          throw new AdsAmbiguousMutationError(
            'Amazon Ads mutation outcome is unknown after a network failure'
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
        recordApiResult('ads', operation.id, 'retry');
        this.tokenProvider.clear();
        refreshed = true;
        continue;
      }

      if (response.ok) {
        const text = await response.text();
        const result = (text ? JSON.parse(text) : undefined) as T;
        const responseDigest = digest(result);

        if (mutationKey) {
          await this.markMutation(mutationKey, 'completed', responseDigest);
        }

        await this.auditRecord(operation, {
          actionId,
          profileId,
          status: 'executed',
          requestDigest,
          responseDigest,
          amazonRequestId:
            response.headers.get('amazon-advertising-api-request-id') ??
            response.headers.get('x-amzn-requestid') ??
            undefined,
          httpStatus: response.status,
          attempts: attempt + 1
        });
        recordApiResult('ads', operation.id, 'success');
        return result;
      }

      const raw = await response.text();
      let body: unknown = raw;
      try { body = raw ? JSON.parse(raw) : undefined; } catch {}

      const throttled = response.status === 429;
      // Even PUT/DELETE may have been applied before a 5xx. Never
      // automatically replay a mutation with an unknown outcome.
      const retrySafe = !mutation;
      const serverError = response.status >= 500;
      const retryable = retrySafe && (throttled || serverError);

      if (!retryable || attempt === retries) {
        if (mutationKey && serverError) {
          await this.markMutation(
            mutationKey,
            'ambiguous',
            undefined,
            `Amazon Ads API ${response.status}`
          );
        }
        if(mutationKey&&!serverError){
          await this.releaseMutation(mutationKey);
        }
        await this.auditRecord(operation, {
          actionId,
          profileId,
          status: 'failed',
          requestDigest,
          amazonRequestId:
            response.headers.get('amazon-advertising-api-request-id') ??
            response.headers.get('x-amzn-requestid') ??
            undefined,
          httpStatus: response.status,
          attempts: attempt + 1,
          error: `Amazon Ads API ${response.status}`
        });
        if (mutation && serverError) {
          recordApiResult('ads', operation.id, 'ambiguous');
          throw new AdsAmbiguousMutationError(
            `Amazon Ads API ${response.status}; mutation outcome is unknown`
          );
        }
        recordApiResult('ads', operation.id, 'failure');
        throw new Error(
          `Amazon Ads API ${response.status}: ${typeof body === 'string' ? body : JSON.stringify(body)}`
        );
      }

      recordApiResult('ads', operation.id, 'retry');
      const retryAfter = Number(response.headers.get('retry-after'));
      if (Number.isFinite(retryAfter) && retryAfter > 0) {
        await new Promise(resolve => setTimeout(resolve, retryAfter * 1000));
      } else {
        await this.backoff(attempt);
      }
    }

    throw new Error('unreachable');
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
    operation: AdsOperation,
    partial: {
      actionId: string;
      profileId?: string;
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
        marketplaceId: partial.profileId,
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
