import type { AmazonClient } from '../core/amazon-client.js';
import type { OperationDescriptor } from '../core/types.js';
import type { CatalogService } from './catalog.js';
import type { PricingService } from './pricing.js';
import type { ReportsService } from './reports.js';
import type { NotificationSubscriptionsService, SubscriptionResponse } from './notification-subscriptions.js';
import type {
  CompetitorHistoryStore,
  CompetitorSnapshotData,
  BsrRankEntry,
  FeaturedOfferEntry
} from './competitor-history.js';

/**
 * Verified against the Product Pricing API v0 reference
 * (developer-docs.amazon.com/sp-api/docs/product-pricing-api-v0-reference):
 * GET /products/pricing/v0/items/{Asin}/offers
 * Query: MarketplaceId (required), ItemCondition (required), CustomerType (optional).
 * Usage plan: 0.5 rps / burst 1 for batch; 5 rps / burst 10 for single item.
 */
export const ITEM_OFFERS: OperationDescriptor = {
  id: 'pricing.getItemOffers.v0',
  method: 'GET',
  path: '/products/pricing/v0/items/{asin}/offers',
  risk: 'read',
  defaultRatePerSecond: 5,
  defaultBurst: 10
};

/**
 * Verified against the Product Pricing API v0 reference:
 * POST /batches/products/pricing/v0/itemOffers
 * Body: { requests: ItemOffersRequest[1..20] } where each request carries
 * uri, method, MarketplaceId, ItemCondition and optional CustomerType.
 * Usage plan: 0.5 rps / burst 1.
 */
export const ITEM_OFFERS_BATCH: OperationDescriptor = {
  id: 'pricing.getItemOffersBatch.v0',
  method: 'POST',
  path: '/batches/products/pricing/v0/itemOffers',
  risk: 'read',
  defaultRatePerSecond: 0.5,
  defaultBurst: 1
};

export type ItemCondition = 'New' | 'Used' | 'Collectible' | 'Refurbished' | 'Club';
export type CustomerType = 'Consumer' | 'Business';

/**
 * Brand Analytics report types verified as current Reports API report-type
 * values (official report-type-values documentation). These reports are only
 * fulfilled for brand-registered selling partners; every tool below is gated
 * on an explicit brandEligibilityConfirmed flag and Amazon itself rejects
 * requests from ineligible sellers.
 */
export const BRAND_ANALYTICS_REPORT_TYPES = {
  searchQueryPerformance: 'GET_BRAND_ANALYTICS_SEARCH_QUERY_PERFORMANCE_REPORT',
  searchCatalogPerformance: 'GET_BRAND_ANALYTICS_SEARCH_CATALOG_PERFORMANCE_REPORT',
  searchTerms: 'GET_BRAND_ANALYTICS_SEARCH_TERMS_REPORT',
  marketBasket: 'GET_BRAND_ANALYTICS_MARKET_BASKET_REPORT',
  repeatPurchase: 'GET_BRAND_ANALYTICS_REPEAT_PURCHASE_REPORT'
} as const;

export type BrandAnalyticsReportKind = keyof typeof BRAND_ANALYTICS_REPORT_TYPES;

export function assertBrandAnalyticsEligible(input: {
  brandEligibilityConfirmed?: boolean;
}): void {
  if (input.brandEligibilityConfirmed !== true) {
    throw new Error(
      'Brand Analytics data is only available to brand-registered sellers. ' +
        'Pass brandEligibilityConfirmed:true to confirm this seller is enrolled ' +
        'in Amazon Brand Registry; Amazon rejects the report request otherwise.'
    );
  }
}

export interface UnavailableGap {
  available: false;
  metric: string;
  reason: string;
  detail: string;
  legalAlternatives: string[];
}

function unavailableGap(
  metric: string,
  detail: string,
  legalAlternatives: string[]
): UnavailableGap {
  return {
    available: false,
    metric,
    reason: 'unavailable from authorized sources',
    detail,
    legalAlternatives
  };
}

function asArray(value: unknown): unknown[] {
  return Array.isArray(value) ? value : [];
}

function extractBsrRanks(catalogItem: unknown): BsrRankEntry[] {
  const payload = (catalogItem as { payload?: { salesRanks?: unknown } } | null)?.payload;
  return asArray(payload?.salesRanks)
    .map(rank => {
      const r = rank as {
        rank?: unknown;
        classificationId?: unknown;
        displayGroupRank?: unknown;
        title?: unknown;
      };
      if (typeof r.rank !== 'number') return null;
      const entry: BsrRankEntry = { rank: r.rank };
      if (typeof r.classificationId === 'string') entry.classificationId = r.classificationId;
      if (typeof r.displayGroupRank === 'number') entry.displayGroupRank = r.displayGroupRank;
      if (typeof r.title === 'string') entry.title = r.title;
      return entry;
    })
    .filter((entry): entry is BsrRankEntry => entry !== null);
}

function extractFeaturedOffer(competitive: unknown): FeaturedOfferEntry | null {
  const responses = asArray(
    (competitive as { responses?: unknown } | null)?.responses
  );
  const payload = (
    responses[0] as { body?: { payload?: unknown } } | undefined
  )?.body?.payload as
    | { featuredBuyingOptions?: unknown }
    | undefined;
  const options = asArray(payload?.featuredBuyingOptions);
  const first = options[0] as
    | { segmentPrices?: Array<{ price?: { amount?: unknown; currencyCode?: unknown } }> }
    | undefined;
  const price = first?.segmentPrices?.[0]?.price;
  if (price && typeof price.amount === 'number') {
    const entry: FeaturedOfferEntry = { price: price.amount };
    if (typeof price.currencyCode === 'string') entry.currencyCode = price.currencyCode;
    return entry;
  }
  return null;
}

function extractOfferCount(offers: unknown): number | null {
  const payload = (offers as { payload?: unknown } | null)?.payload as
    | { Summary?: { TotalOfferCount?: unknown }; Offers?: unknown }
    | undefined;
  if (typeof payload?.Summary?.TotalOfferCount === 'number') {
    return payload.Summary.TotalOfferCount;
  }
  const list = asArray(payload?.Offers);
  return list.length > 0 ? list.length : null;
}

export class CompetitorResearchService {
  constructor(
    private readonly client: AmazonClient,
    private readonly catalog: CatalogService,
    private readonly pricing: PricingService,
    private readonly reports: ReportsService,
    private readonly notifications: NotificationSubscriptionsService,
    private readonly history: CompetitorHistoryStore,
    private readonly sellerId: string
  ) {}

  /** Current BSR via Catalog Items salesRanks (verified: GET /catalog/2022-04-01/items/{asin}). */
  bsr(marketplaceId: string, asin: string) {
    return this.catalog.get(marketplaceId, asin, {
      includedData: ['salesRanks', 'summaries']
    });
  }

  /** Current Featured Offer / buy-box signals via getCompetitiveSummary (up to 20 ASINs). */
  featuredOffer(
    marketplaceId: string,
    asins: string[],
    includedData: Array<
      'featuredBuyingOptions' | 'referencePrices' | 'lowestPricedOffers' | 'similarItems'
    > = ['featuredBuyingOptions', 'referencePrices', 'lowestPricedOffers']
  ) {
    return this.pricing.competitiveSummary(marketplaceId, asins, includedData);
  }

  /** Current competing/lowest-priced offers for one ASIN (verified: GET /products/pricing/v0/items/{Asin}/offers). */
  itemOffers(
    marketplaceId: string,
    asin: string,
    input: { itemCondition: ItemCondition; customerType?: CustomerType } = {
      itemCondition: 'New'
    }
  ) {
    const op = {
      ...ITEM_OFFERS,
      path: ITEM_OFFERS.path.replace('{asin}', encodeURIComponent(asin))
    };
    return this.client.request(op, marketplaceId, {
      query: {
        MarketplaceId: marketplaceId,
        ItemCondition: input.itemCondition,
        CustomerType: input.customerType
      }
    });
  }

  /** Current offers for up to 20 ASINs (verified: POST /batches/products/pricing/v0/itemOffers). */
  itemOffersBatch(
    marketplaceId: string,
    asins: string[],
    input: { itemCondition: ItemCondition; customerType?: CustomerType } = {
      itemCondition: 'New'
    }
  ) {
    return this.client.request(ITEM_OFFERS_BATCH, marketplaceId, {
      body: {
        requests: asins.slice(0, 20).map(asin => ({
          uri: `/products/pricing/v0/items/${encodeURIComponent(asin)}/offers`,
          method: 'GET',
          MarketplaceId: marketplaceId,
          ItemCondition: input.itemCondition,
          ...(input.customerType ? { CustomerType: input.customerType } : {})
        }))
      }
    });
  }

  /**
   * Record one prospective snapshot for an ASIN into this seller's
   * tenant-scoped history. History only exists from the moment recording
   * starts: there is no pre-existing historical BSR/buy-box data from
   * authorized sources, and this tool never reads another seller's data.
   */
  async recordSnapshot(
    marketplaceId: string,
    asin: string,
    source: 'manual' | 'scheduled' = 'manual'
  ) {
    const [catalogItem, competitive, offers] = await Promise.all([
      this.bsr(marketplaceId, asin),
      this.featuredOffer(marketplaceId, [asin]),
      this.itemOffers(marketplaceId, asin)
    ]);
    const data: CompetitorSnapshotData = {
      bsrRanks: extractBsrRanks(catalogItem),
      featuredOffer: extractFeaturedOffer(competitive),
      offerCount: extractOfferCount(offers),
      raw: { catalog: catalogItem, competitive, offers }
    };
    return this.history.record({
      asin,
      marketplaceId,
      data,
      source
    });
  }

  historyFor(
    marketplaceId: string,
    asin: string,
    query: { since?: string; until?: string; limit?: number } = {}
  ) {
    return this.history.history(asin, marketplaceId, query);
  }

  trackedAsins(marketplaceId?: string) {
    return this.history.trackedAsins(marketplaceId);
  }

  /**
   * Subscribe to ANY_OFFER_CHANGED (verified official notification type) so
   * offer/Featured-Offer changes arrive event-driven and can extend the
   * tenant's prospective history. Uses the standard subscription flow with
   * owner approval.
   */
  subscribeOfferChanges(
    marketplaceId: string,
    input: {
      destinationId: string;
      payloadVersion?: string;
      eventFilter?: Record<string, unknown>;
      approved?: boolean;
    }
  ) {
    return this.notifications.create(marketplaceId, {
      notificationType: 'ANY_OFFER_CHANGED',
      destinationId: input.destinationId,
      payloadVersion: input.payloadVersion,
      eventFilter: input.eventFilter,
      approved: input.approved
    });
  }

  /**
   * Brand Analytics via the Reports API, strictly gated to brand-registered
   * sellers. Implemented only through verified report-type values; there is
   * no invented Brand Analytics REST endpoint in this module.
   */
  async brandAnalyticsReport(
    marketplaceId: string,
    kind: BrandAnalyticsReportKind,
    input: {
      dataStartTime?: string;
      dataEndTime?: string;
      brandEligibilityConfirmed?: boolean;
      approved?: boolean;
    }
  ) {
    assertBrandAnalyticsEligible(input);
    return this.reports.start(
      marketplaceId,
      {
        reportType: BRAND_ANALYTICS_REPORT_TYPES[kind],
        dataStartTime: input.dataStartTime,
        dataEndTime: input.dataEndTime
      },
      input.approved
    );
  }

  /** Honest gap: arbitrary competitor organic keyword rank at scale is unclosable from authorized sources. */
  keywordRank(): UnavailableGap {
    return unavailableGap(
      'competitor_keyword_rank',
      'Amazon exposes no authorized API for arbitrary competitor organic keyword ranks at scale. ' +
        'Catalog searchCatalogItems returns relevance-ordered results for discovery, not rank positions, ' +
        'and must never be substituted for true organic rank.',
      [
        'competitor_search_catalog (product discovery via catalog keyword search)',
        'competitor_brand_search_query_performance (own-brand search-funnel data for eligible brand sellers)'
      ]
    );
  }

  /** Honest gap: arbitrary competitor review-count velocity is unclosable from authorized sources. */
  reviewVelocity(): UnavailableGap {
    return unavailableGap(
      'competitor_review_velocity',
      'Amazon exposes no authorized API for arbitrary competitor review-count velocity. ' +
        'Customer Reviews data via SP-API is limited to the selling partner\u2019s own products.',
      [
        'competitor_record_snapshot (prospective offer/BSR history from recording start)',
        'competitor_get_history (trend analysis over the tenant\u2019s own recorded history)'
      ]
    );
  }
}
