import { FileAuditStore } from '../core/audit.js';
import { FileIdempotencyStore } from '../core/idempotency.js';
import { sellerScopedPath } from '../core/seller-scope.js';
import { AdsClient } from './client.js';
import { requireAdsSession, type AdsSession } from './context.js';
import { AdsTokenManager } from './token-manager.js';
import { SponsoredProductsReadService } from './sp-read.js';
import { SponsoredProductsWriteService } from './sp-write.js';
import { SponsoredProductsNegativesService } from './sp-negatives.js';
import { SponsoredProductsGuidanceService } from './sp-guidance.js';
import { SponsoredProductsBudgetRulesService } from './sp-budget-rules.js';
import { SponsoredBrandsUnifiedService } from './sb-unified.js';
import { SponsoredDisplayV3Service } from './sd-v3.js';
import { getDistributedState } from '../distributed/state.js';

export interface AdsAppConfig {
  clientId: string;
  clientSecret: string;
}

export function adsAppConfigFromEnv(
  env = process.env
): AdsAppConfig | undefined {
  const clientId = env.ADS_LWA_CLIENT_ID || env.LWA_CLIENT_ID;
  const clientSecret = env.ADS_LWA_CLIENT_SECRET || env.LWA_CLIENT_SECRET;
  if (!clientId || !clientSecret) return undefined;
  return { clientId, clientSecret };
}

export function createAdsRuntimeForSession(
  session: AdsSession,
  app = adsAppConfigFromEnv()
) {
  if (!app) {
    throw new Error('Amazon Ads LWA application credentials are not configured');
  }

  const tokenManager = new AdsTokenManager({
    clientId: app.clientId,
    clientSecret: app.clientSecret,
    refreshToken: session.refreshToken
  });

  const distributed=getDistributedState();
  // Same seller-scoped namespacing as src/runtime.ts: one seller's audit and
  // idempotency records must never share a file with another seller's.
  const audit = distributed?.auditStore ?? new FileAuditStore(
    sellerScopedPath(
      process.env.AUDIT_LOG_PATH,
      'audit.jsonl',
      session.sellerId
    )
  );

  const idempotency = {
    store: distributed?.idempotencyStore ?? new FileIdempotencyStore(
      sellerScopedPath(
        process.env.IDEMPOTENCY_LOG_PATH,
        'idempotency.jsonl',
        session.sellerId
      )
    ),
    sellerId: session.sellerId,
    windowMs: Math.max(
      30_000,
      Number(process.env.IDEMPOTENCY_WINDOW_SECONDS || 900) * 1000
    )
  };

  const client = new AdsClient(
    tokenManager,
    app.clientId,
    session.region,
    session.profiles,
    distributed?.adsRateLimiter,
    { store: audit, sellerId: session.sellerId },
    idempotency
  );

  return {
    session,
    client,
    sponsoredProducts: new SponsoredProductsReadService(client),
    sponsoredProductsWrites: new SponsoredProductsWriteService(client),
    spNegatives: new SponsoredProductsNegativesService(client),
    spGuidance: new SponsoredProductsGuidanceService(client),
    spBudgetRules: new SponsoredProductsBudgetRulesService(client),
    sponsoredBrands: new SponsoredBrandsUnifiedService(client),
    sponsoredDisplay: new SponsoredDisplayV3Service(client)
  };
}

export type AdsRuntime = ReturnType<typeof createAdsRuntimeForSession>;

export function adsRuntimeForCurrentSession(): AdsRuntime {
  return createAdsRuntimeForSession(requireAdsSession());
}
