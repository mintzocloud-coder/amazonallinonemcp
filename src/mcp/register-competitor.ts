import type { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { z } from 'zod';
import type { AmazonRuntime } from '../runtime.js';
import { guardToolHandler } from './result.js';

const marketplaceHint =
  'Requires marketplaceId (e.g. ATVPDKIKX0DER for amazon.com, A21TJRUUN4KGV for amazon.in).';

const itemCondition = z.enum(['New', 'Used', 'Collectible', 'Refurbished', 'Club']);
const customerType = z.enum(['Consumer', 'Business']);

export function registerCompetitorTools(server: McpServer, runtime: () => AmazonRuntime): void {
  server.registerTool('competitor_get_bsr', {
    description: 'Get the current Best Sellers Rank (BSR) for a catalog ASIN via the Catalog Items salesRanks dataset. Use this for current rank only; there is no authorized source for pre-existing historical BSR, so pair it with competitor_record_snapshot to build prospective history. Requires marketplaceId and asin. Read-only. ' + marketplaceHint,
    inputSchema: z.object({ marketplaceId: z.string().min(1), asin: z.string().min(1) }),
    annotations: { readOnlyHint: true, idempotentHint: true, openWorldHint: true, title: 'Get competitor BSR' }
  }, input => guardToolHandler(async () => await runtime().competitorResearch.bsr(input.marketplaceId, input.asin)));

  server.registerTool('competitor_get_featured_offer', {
    description: 'Get current Featured Offer (Buy Box) and competitive pricing signals for up to 20 ASINs at once via getCompetitiveSummary. Returns featured buying options, reference prices, and lowest-priced offers per ASIN. Use competitor_get_bsr for rank and competitor_get_offers for the full offer list of one ASIN. Requires marketplaceId and 1-20 asins. Read-only. ' + marketplaceHint,
    inputSchema: z.object({
      marketplaceId: z.string().min(1),
      asins: z.array(z.string().min(1)).min(1).max(20),
      includedData: z.array(z.enum(['featuredBuyingOptions', 'referencePrices', 'lowestPricedOffers', 'similarItems'])).optional()
    }),
    annotations: { readOnlyHint: true, idempotentHint: true, openWorldHint: true, title: 'Get featured offer signals' }
  }, input => guardToolHandler(async () => await runtime().competitorResearch.featuredOffer(
    input.marketplaceId, input.asins, input.includedData
  )));

  server.registerTool('competitor_get_offers', {
    description: 'Get the current lowest-priced competing offers for one ASIN via getItemOffers, including offer count signals. Use this for one ASIN; use competitor_get_offers_batch for up to 20 ASINs at once. Requires marketplaceId, asin, and itemCondition (New, Used, Collectible, Refurbished, Club); optional customerType (Consumer or Business). Read-only. ' + marketplaceHint,
    inputSchema: z.object({
      marketplaceId: z.string().min(1),
      asin: z.string().min(1),
      itemCondition,
      customerType: customerType.optional()
    }),
    annotations: { readOnlyHint: true, idempotentHint: true, openWorldHint: true, title: 'Get competitor offers' }
  }, input => guardToolHandler(async () => await runtime().competitorResearch.itemOffers(
    input.marketplaceId, input.asin, { itemCondition: input.itemCondition, customerType: input.customerType }
  )));

  server.registerTool('competitor_get_offers_batch', {
    description: 'Get the current lowest-priced competing offers for up to 20 ASINs in one batch call via getItemOffersBatch. Prefer this over repeated competitor_get_offers calls for tracked-ASIN lists; it uses one batch request (0.5 rps). Requires marketplaceId, 1-20 asins, and itemCondition; optional customerType. Read-only. ' + marketplaceHint,
    inputSchema: z.object({
      marketplaceId: z.string().min(1),
      asins: z.array(z.string().min(1)).min(1).max(20),
      itemCondition,
      customerType: customerType.optional()
    }),
    annotations: { readOnlyHint: true, idempotentHint: true, openWorldHint: true, title: 'Get competitor offers batch' }
  }, input => guardToolHandler(async () => await runtime().competitorResearch.itemOffersBatch(
    input.marketplaceId, input.asins, { itemCondition: input.itemCondition, customerType: input.customerType }
  )));

  server.registerTool('competitor_record_snapshot', {
    description: 'Capture a prospective competitor-data snapshot for one ASIN: current BSR, Featured Offer signals, and offer count, stored in this seller\'s tenant-isolated history only. History exists solely from the moment you start recording; there is no authorized source for backfilled history, and snapshots are never shared across sellers (no cross-customer data lake). Requires marketplaceId and asin. Writes local tenant storage only; does not change live Amazon data.',
    inputSchema: z.object({
      marketplaceId: z.string().min(1),
      asin: z.string().min(1),
      source: z.enum(['manual', 'scheduled']).optional()
    }),
    annotations: { readOnlyHint: true, idempotentHint: false, openWorldHint: true, title: 'Record competitor snapshot' }
  }, input => guardToolHandler(async () => await runtime().competitorResearch.recordSnapshot(
    input.marketplaceId, input.asin, input.source ?? 'manual'
  )));

  server.registerTool('competitor_get_history', {
    description: 'Query this seller\'s own recorded competitor snapshots for one ASIN: BSR, Featured Offer, and offer-count observations over time. Returns only data this tenant recorded via competitor_record_snapshot or offer-change notifications, optionally filtered by since/until (ISO 8601) and limited. This is local stored data, not live Amazon data. Requires marketplaceId and asin. Read-only.',
    inputSchema: z.object({
      marketplaceId: z.string().min(1),
      asin: z.string().min(1),
      since: z.string().optional(),
      until: z.string().optional(),
      limit: z.number().int().positive().max(5000).optional()
    }),
    annotations: { readOnlyHint: true, idempotentHint: true, openWorldHint: true, title: 'Get competitor history' }
  }, input => guardToolHandler(async () => await runtime().competitorResearch.historyFor(
    input.marketplaceId, input.asin, { since: input.since, until: input.until, limit: input.limit }
  )));

  server.registerTool('competitor_list_tracked_asins', {
    description: 'List the ASINs this seller is tracking with recorded competitor history: snapshot counts and first/last capture times. Tenant-scoped: only this seller\'s tracked ASINs are ever listed. Optionally filter by marketplaceId. Read-only.',
    inputSchema: z.object({ marketplaceId: z.string().optional() }),
    annotations: { readOnlyHint: true, idempotentHint: true, openWorldHint: true, title: 'List tracked ASINs' }
  }, input => guardToolHandler(async () => await runtime().competitorResearch.trackedAsins(input.marketplaceId)));

  server.registerTool('competitor_subscribe_offer_changes', {
    description: 'Subscribe to the ANY_OFFER_CHANGED notification type so competitor offer and Featured Offer changes arrive event-driven and can extend this tenant\'s prospective history. This is a configuration change on the seller\'s Amazon account; use list_notification_subscriptions to inspect existing subscriptions. Requires marketplaceId, destinationId, and approved=true. Mutating: changes live Amazon data. Requires owner approval — confirm with the user before calling. ' + marketplaceHint,
    inputSchema: z.object({
      marketplaceId: z.string().min(1),
      destinationId: z.string().min(1),
      payloadVersion: z.string().optional(),
      approved: z.literal(true)
    }),
    annotations: { destructiveHint: true, idempotentHint: false, openWorldHint: true, title: 'Subscribe to offer changes' }
  }, input => guardToolHandler(async () => await runtime().competitorResearch.subscribeOfferChanges(
    input.marketplaceId,
    { destinationId: input.destinationId, payloadVersion: input.payloadVersion, approved: input.approved }
  )));



  server.registerTool('competitor_brand_search_query_performance', {
    description: 'Request the Brand Analytics Search Query Performance report (query impressions, clicks, cart adds, purchases) for this seller\'s brand. STRICTLY gated: only brand-registered sellers are eligible — pass brandEligibilityConfirmed:true to confirm Brand Registry enrollment, otherwise the call is rejected before reaching Amazon. Requires marketplaceId, brandEligibilityConfirmed:true, and approved=true; optional dataStartTime/dataEndTime (ISO 8601). Mutating: consumes report quota on live Amazon data. Requires owner approval — confirm with the user before calling. ' + marketplaceHint,
    inputSchema: z.object({
      marketplaceId: z.string().min(1),
      dataStartTime: z.string().optional(),
      dataEndTime: z.string().optional(),
      brandEligibilityConfirmed: z.literal(true),
      approved: z.literal(true)
    }),
    annotations: { destructiveHint: true, idempotentHint: false, openWorldHint: true, title: 'Brand search query performance' }
  }, input => guardToolHandler(async () => await runtime().competitorResearch.brandAnalyticsReport(
    input.marketplaceId,
    'searchQueryPerformance',
    {
      dataStartTime: input.dataStartTime,
      dataEndTime: input.dataEndTime,
      brandEligibilityConfirmed: input.brandEligibilityConfirmed,
      approved: input.approved
    }
  )));

  server.registerTool('competitor_brand_search_catalog_performance', {
    description: 'Request the Brand Analytics Search Catalog Performance report (search-funnel and catalog intelligence) for this seller\'s brand. STRICTLY gated: only brand-registered sellers are eligible — pass brandEligibilityConfirmed:true to confirm Brand Registry enrollment, otherwise the call is rejected before reaching Amazon. Requires marketplaceId, brandEligibilityConfirmed:true, and approved=true; optional dataStartTime/dataEndTime (ISO 8601). Mutating: consumes report quota on live Amazon data. Requires owner approval — confirm with the user before calling. ' + marketplaceHint,
    inputSchema: z.object({
      marketplaceId: z.string().min(1),
      dataStartTime: z.string().optional(),
      dataEndTime: z.string().optional(),
      brandEligibilityConfirmed: z.literal(true),
      approved: z.literal(true)
    }),
    annotations: { destructiveHint: true, idempotentHint: false, openWorldHint: true, title: 'Brand search catalog performance' }
  }, input => guardToolHandler(async () => await runtime().competitorResearch.brandAnalyticsReport(
    input.marketplaceId,
    'searchCatalogPerformance',
    {
      dataStartTime: input.dataStartTime,
      dataEndTime: input.dataEndTime,
      brandEligibilityConfirmed: input.brandEligibilityConfirmed,
      approved: input.approved
    }
  )));

  server.registerTool('competitor_keyword_rank', {
    description: 'Check an arbitrary competitor ASIN\'s organic keyword rank. This metric is UNAVAILABLE from authorized sources: Amazon exposes no API for competitor organic keyword ranks at scale, and catalog search positions must never be substituted for true organic rank. This tool always returns available:false with legal alternatives instead of fabricated data. Read-only, local-only.',
    inputSchema: z.object({
      marketplaceId: z.string().min(1),
      asin: z.string().min(1),
      keyword: z.string().min(1)
    }),
    annotations: { readOnlyHint: true, idempotentHint: true, openWorldHint: false, title: 'Competitor keyword rank' }
  }, input => guardToolHandler(async () => ({
    ...runtime().competitorResearch.keywordRank(),
    requested: { marketplaceId: input.marketplaceId, asin: input.asin, keyword: input.keyword }
  })));

  server.registerTool('competitor_review_velocity', {
    description: 'Check an arbitrary competitor ASIN\'s review-count velocity. This metric is UNAVAILABLE from authorized sources: Amazon exposes no API for competitor review velocity, and SP-API customer-review data covers only the selling partner\'s own products. This tool always returns available:false with legal alternatives instead of fabricated data. Read-only, local-only.',
    inputSchema: z.object({ marketplaceId: z.string().min(1), asin: z.string().min(1) }),
    annotations: { readOnlyHint: true, idempotentHint: true, openWorldHint: false, title: 'Competitor review velocity' }
  }, input => guardToolHandler(async () => ({
    ...runtime().competitorResearch.reviewVelocity(),
    requested: { marketplaceId: input.marketplaceId, asin: input.asin }
  })));
}
