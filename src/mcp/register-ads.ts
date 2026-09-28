import type { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { z } from 'zod';
import type { AdsRuntime } from '../ads/runtime.js';
import { guardToolHandler } from './result.js';
import { PortfoliosService } from '../ads/portfolios.js';
import { MarketingStreamService } from '../ads/marketing-stream.js';
import { AmcService } from '../ads/amc.js';
import { RecommendationsService } from '../ads/recommendations.js';
import { BrandStoresService } from '../ads/brand-stores.js';
import { BillingService } from '../ads/billing.js';
import { SponsoredProductsOptimizationRulesService } from '../ads/sp-optimization-rules.js';
import { SponsoredBrandsBudgetRulesService } from '../ads/sb-budget-rules.js';

const sbAssetImageSchema=z.object({
  assetId:z.string().min(1),
  assetVersion:z.string().min(1),
  formatProperties:z.array(z.object({
    top:z.number().int().optional(),
    left:z.number().int().optional(),
    width:z.number().int().optional(),
    height:z.number().int().optional()
  }).strict()).max(10).optional()
}).strict();

const sbCreativeSchema=z.discriminatedUnion('format',[
  z.object({
    format:z.literal('AUTO_COLLECTION'),
    brand:z.string().min(1),
    brandLogo:sbAssetImageSchema.optional(),
    productExclusions:z.array(z.string().min(1)).max(1000).optional()
  }).strict(),
  z.object({
    format:z.literal('MANUAL_COLLECTION'),
    brand:z.string().min(1),
    brandLogo:sbAssetImageSchema.optional(),
    productIds:z.array(z.string().min(1)).min(3).max(10),
    title:z.string().optional(),
    landingPageType:z.enum(['ASIN_LIST','STORE']),
    landingPageUrl:z.string().min(1).optional()
  }).strict(),
  z.object({
    format:z.literal('PRODUCT_COLLECTION'),
    brand:z.string().min(1),
    brandLogos:z.array(sbAssetImageSchema).min(1).max(2),
    customImages:z.array(sbAssetImageSchema).min(1).max(5),
    headline:z.string().min(1),
    productIds:z.array(z.string().min(1)).max(3).optional(),
    landingPageType:z.enum(['ASIN_LIST','CUSTOM_URL','STORE']),
    landingPageUrl:z.string().min(1).optional(),
    landingPageAsins:z.array(z.string().min(1)).min(1).max(100).optional(),
    enableCreativeAutoTranslation:z.boolean().optional()
  }).strict(),
  z.object({
    format:z.literal('VIDEO'),
    video:z.object({
      assetId:z.string().min(1),
      assetVersion:z.string().min(1)
    }).strict(),
    brand:z.string().min(1).optional(),
    brandLogo:sbAssetImageSchema.optional(),
    headline:z.string().min(1).optional(),
    productIds:z.array(z.string().min(1)).max(3).optional(),
    landingPageType:z.enum(['DETAIL_PAGE','STORE']).optional(),
    landingPageUrl:z.string().min(1).optional(),
    enableCreativeAutoTranslation:z.boolean().optional()
  }).strict(),
  z.object({
    format:z.literal('STORE_SPOTLIGHT'),
    brand:z.string().min(1),
    brandLogo:sbAssetImageSchema,
    headline:z.string().min(1),
    landingPageUrl:z.string().min(1),
    cards:z.array(z.object({
      headline:z.string().min(1),
      landingPageUrl:z.string().min(1),
      productId:z.string().min(1)
    }).strict()).length(3),
    enableCreativeAutoTranslation:z.boolean().optional()
  }).strict(),
  z.object({
    format:z.literal('BRAND_GALLERY'),
    brand:z.string().min(1),
    brandLogo:sbAssetImageSchema,
    customImage:sbAssetImageSchema,
    headline:z.string().min(1),
    landingPageUrl:z.string().min(1),
    cards:z.array(z.object({
      headline:z.string().min(1),
      landingPageUrl:z.string().min(1),
      customImage:sbAssetImageSchema
    }).strict()).min(3).max(5),
    enableCreativeAutoTranslation:z.boolean().optional()
  }).strict()
]);

export function registerAdsTools(
  server: McpServer,
  runtime: () => AdsRuntime
): void {
  server.registerTool('ads_list_profiles', {
    description:
      'List all Amazon Ads profiles discovered for the linked regional Ads account. Use this to FIND the right profileId before any other Ads call; use ads_refresh_profiles if the list looks stale, and ads_profile_status to see which profile is currently selected. No parameters needed. Read-only.',
    inputSchema: z.object({}),
    annotations: { readOnlyHint: true, idempotentHint: true, openWorldHint: true, title: 'Ads list profiles' }
  }, () => guardToolHandler(async () => {
    const ads = runtime();
    return {
      region: ads.session.region,
      selectedProfileId: ads.session.selectedProfileId,
      profiles: ads.session.profiles
    };
  }));

  server.registerTool('ads_refresh_profiles', {
    description:
      'Re-fetch the Amazon Ads profile list live from the linked regional Ads endpoint. Use this when ads_list_profiles looks outdated — it pulls fresh profiles instead of the cached session list. No parameters needed. Read-only.',
    inputSchema: z.object({}),
    annotations: { readOnlyHint: true, idempotentHint: true, openWorldHint: true, title: 'Ads refresh profiles' }
  }, () => guardToolHandler(async () => {
    const ads = runtime();
    const profiles = await ads.client.listProfiles();
    return {
      region: ads.session.region,
      profiles
    };
  }));

  server.registerTool('ads_profile_status', {
    description:
      'Show whether Amazon Ads is linked and which profile is currently selected, including that profile\'s details. Use this to confirm the active profile before other Ads calls; use ads_list_profiles to find a different one. Takes an optional profileId, defaulting to the selected profile. Read-only.',
    inputSchema: z.object({
      profileId: z.string().optional()
    }),
    annotations: { readOnlyHint: true, idempotentHint: true, openWorldHint: true, title: 'Ads profile status' }
  }, input => guardToolHandler(async () => {
    const ads = runtime();
    const selected = input.profileId ?? ads.session.selectedProfileId;
    return {
      linked: true,
      region: ads.session.region,
      selectedProfileId: selected,
      profile:
        ads.session.profiles.find(p => p.profileId === selected) ?? null
    };
  }));

  server.registerTool('ads_sp_list_campaigns', {
    description: 'List Sponsored Products campaigns — keyword- and product-targeted ads on Amazon product and search pages — for one Ads profile. Use this to FIND campaigns by filters; use ads_sp_get_campaign only when you already have the campaignId. Requires profileId (your Ads account profile — find via ads_list_profiles); filters: stateFilter (array), campaignIdFilter (array); page with maxResults and nextToken. Read-only.',
    inputSchema: z.object({
      profileId: z.string().min(1),
      stateFilter: z.array(z.enum(['ENABLED','PAUSED','ARCHIVED'])).optional(),
      campaignIdFilter: z.array(z.union([z.string(),z.number()])).optional(),
      maxResults: z.number().int().min(1).max(100).optional(),
      nextToken: z.string().optional()
    }),
    annotations: { readOnlyHint: true, idempotentHint: true, openWorldHint: true, title: 'Ads sp list campaigns' }
  }, input => guardToolHandler(async () => {
    const ads = runtime();
    return await ads.sponsoredProducts.listCampaigns(input.profileId,input);
  }));

  server.registerTool('ads_sp_get_campaign', {
    description: 'Fetch exactly one Sponsored Products campaign by its campaignId. Use the list tool to FIND by filters; use the get_* tool only when you already have the ID. Requires profileId (your Ads account profile — find via ads_list_profiles) and campaignId. Read-only.',
    inputSchema: z.object({
      profileId: z.string().min(1),
      campaignId: z.union([z.string(),z.number()])
    }),
    annotations: { readOnlyHint: true, idempotentHint: true, openWorldHint: true, title: 'Ads sp get campaign' }
  }, input => guardToolHandler(async () => {
    const ads = runtime();
    return await ads.sponsoredProducts.getCampaign(input.profileId,input.campaignId);
  }));

  server.registerTool('ads_sp_list_ad_groups', {
    description: 'List Sponsored Products ad groups for one Ads profile. Use this to FIND ad groups by filters; use ads_sp_get_ad_group only when you already have the adGroupId. Requires profileId (your Ads account profile — find via ads_list_profiles); filters: stateFilter (array), campaignIdFilter (array), adGroupIdFilter (array); page with maxResults and nextToken. Read-only.',
    inputSchema: z.object({
      profileId: z.string().min(1),
      stateFilter: z.array(z.enum(['ENABLED','PAUSED','ARCHIVED'])).optional(),
      campaignIdFilter: z.array(z.union([z.string(),z.number()])).optional(),
      adGroupIdFilter: z.array(z.union([z.string(),z.number()])).optional(),
      maxResults: z.number().int().min(1).max(100).optional(),
      nextToken: z.string().optional()
    }),
    annotations: { readOnlyHint: true, idempotentHint: true, openWorldHint: true, title: 'Ads sp list ad groups' }
  }, input => guardToolHandler(async () => {
    const ads = runtime();
    return await ads.sponsoredProducts.listAdGroups(input.profileId,input);
  }));

  server.registerTool('ads_sp_get_ad_group', {
    description: 'Fetch exactly one Sponsored Products ad group by its adGroupId. Use the list tool to FIND by filters; use the get_* tool only when you already have the ID. Requires profileId (your Ads account profile — find via ads_list_profiles) and adGroupId. Read-only.',
    inputSchema: z.object({
      profileId: z.string().min(1),
      adGroupId: z.union([z.string(),z.number()])
    }),
    annotations: { readOnlyHint: true, idempotentHint: true, openWorldHint: true, title: 'Ads sp get ad group' }
  }, input => guardToolHandler(async () => {
    const ads = runtime();
    return await ads.sponsoredProducts.getAdGroup(input.profileId,input.adGroupId);
  }));

  server.registerTool('ads_sp_list_keywords', {
    description: 'List Sponsored Products keyword targets for one Ads profile. Use this to FIND keywords by filters; use ads_sp_get_keyword only when you already have the keywordId. Requires profileId (your Ads account profile — find via ads_list_profiles); filters: stateFilter (array), campaignIdFilter (array), adGroupIdFilter (array), keywordIdFilter (array), matchTypeFilter (array of EXACT, PHRASE, BROAD); page with maxResults and nextToken. Read-only.',
    inputSchema: z.object({
      profileId: z.string().min(1),
      stateFilter: z.array(z.enum(['ENABLED','PAUSED','ARCHIVED'])).optional(),
      campaignIdFilter: z.array(z.union([z.string(),z.number()])).optional(),
      adGroupIdFilter: z.array(z.union([z.string(),z.number()])).optional(),
      keywordIdFilter: z.array(z.union([z.string(),z.number()])).optional(),
      matchTypeFilter: z.array(z.enum(['EXACT','PHRASE','BROAD'])).optional(),
      maxResults: z.number().int().min(1).max(100).optional(),
      nextToken: z.string().optional()
    }),
    annotations: { readOnlyHint: true, idempotentHint: true, openWorldHint: true, title: 'Ads sp list keywords' }
  }, input => guardToolHandler(async () => {
    const ads = runtime();
    return await ads.sponsoredProducts.listKeywords(input.profileId,input);
  }));

  server.registerTool('ads_sp_get_keyword', {
    description: 'Fetch exactly one Sponsored Products keyword by its keywordId. Use the list tool to FIND by filters; use the get_* tool only when you already have the ID. Requires profileId (your Ads account profile — find via ads_list_profiles) and keywordId. Read-only.',
    inputSchema: z.object({
      profileId: z.string().min(1),
      keywordId: z.union([z.string(),z.number()])
    }),
    annotations: { readOnlyHint: true, idempotentHint: true, openWorldHint: true, title: 'Ads sp get keyword' }
  }, input => guardToolHandler(async () => {
    const ads = runtime();
    return await ads.sponsoredProducts.getKeyword(input.profileId,input.keywordId);
  }));

  server.registerTool('ads_sp_list_targets', {
    description: 'List Sponsored Products product and category targets (ASIN- and category-based targeting) for one Ads profile. Use this to FIND targets by filters; use ads_sp_get_target only when you already have the targetId. Requires profileId (your Ads account profile — find via ads_list_profiles); filters: stateFilter (array), campaignIdFilter (array), adGroupIdFilter (array); page with maxResults and nextToken. Read-only.',
    inputSchema: z.object({
      profileId: z.string().min(1),
      stateFilter: z.array(z.enum(['ENABLED','PAUSED','ARCHIVED'])).optional(),
      campaignIdFilter: z.array(z.union([z.string(),z.number()])).optional(),
      adGroupIdFilter: z.array(z.union([z.string(),z.number()])).optional(),
      maxResults: z.number().int().min(1).max(100).optional(),
      nextToken: z.string().optional()
    }),
    annotations: { readOnlyHint: true, idempotentHint: true, openWorldHint: true, title: 'Ads sp list targets' }
  }, input => guardToolHandler(async () => {
    const ads = runtime();
    return await ads.sponsoredProducts.listTargets(input.profileId,input);
  }));

  server.registerTool('ads_sp_get_target', {
    description: 'Fetch exactly one Sponsored Products target by its targetId. Use the list tool to FIND by filters; use the get_* tool only when you already have the ID. Requires profileId (your Ads account profile — find via ads_list_profiles) and targetId. Read-only.',
    inputSchema: z.object({
      profileId: z.string().min(1),
      targetId: z.union([z.string(),z.number()])
    }),
    annotations: { readOnlyHint: true, idempotentHint: true, openWorldHint: true, title: 'Ads sp get target' }
  }, input => guardToolHandler(async () => {
    const ads = runtime();
    return await ads.sponsoredProducts.getTarget(input.profileId,input.targetId);
  }));

  server.registerTool('ads_sp_list_product_ads', {
    description: 'List Sponsored Products product ads (the advertised ASINs) for one Ads profile. Use this to FIND ads by filters; use ads_sp_get_product_ad only when you already have the adId. Requires profileId (your Ads account profile — find via ads_list_profiles); filters: stateFilter (array), campaignIdFilter (array), adGroupIdFilter (array); page with maxResults and nextToken. Read-only.',
    inputSchema: z.object({
      profileId: z.string().min(1),
      stateFilter: z.array(z.enum(['ENABLED','PAUSED','ARCHIVED'])).optional(),
      campaignIdFilter: z.array(z.union([z.string(),z.number()])).optional(),
      adGroupIdFilter: z.array(z.union([z.string(),z.number()])).optional(),
      maxResults: z.number().int().min(1).max(100).optional(),
      nextToken: z.string().optional()
    }),
    annotations: { readOnlyHint: true, idempotentHint: true, openWorldHint: true, title: 'Ads sp list product ads' }
  }, input => guardToolHandler(async () => {
    const ads = runtime();
    return await ads.sponsoredProducts.listProductAds(input.profileId,input);
  }));

  server.registerTool('ads_sp_get_product_ad', {
    description: 'Fetch exactly one Sponsored Products product ad by its adId. Use the list tool to FIND by filters; use the get_* tool only when you already have the ID. Requires profileId (your Ads account profile — find via ads_list_profiles) and adId. Read-only.',
    inputSchema: z.object({
      profileId: z.string().min(1),
      adId: z.union([z.string(),z.number()])
    }),
    annotations: { readOnlyHint: true, idempotentHint: true, openWorldHint: true, title: 'Ads sp get product ad' }
  }, input => guardToolHandler(async () => {
    const ads = runtime();
    return await ads.sponsoredProducts.getProductAd(input.profileId,input.adId);
  }));


// REMOVED (round-4 audit fix): 5 official Amazon Ads MCP tool registrations
// (ads_check_program_eligibility, ads_check_product_eligibility,
// ads_create_campaign_report, ads_create_report, ads_retrieve_report).
//
// Why: the previous wiring used an invented transport (POST /mcp/{tool} to a
// CloudFront docs CDN default URL) with unverifiable server-side tool names.
// The client (src/ads/official-mcp.ts) now implements the verified official
// transport — regional endpoints (advertising-ai[.eu|-fe].amazon.com/mcp),
// standard MCP JSON-RPC `tools/call`, and the correct auth headers — but the
// exact server-side tool names were NOT verifiable from an authoritative
// source (open beta, volatile surface). Shipping guessed names would be a
// fake integration, so the registrations were removed, not merely broken.
// (The removed code is preserved in git history.)
//
// To re-enable: verify the namespaced tool names against the live server's
// own `tools/list` output, pass them to AdsOfficialMcpClient.callTool(),
// and re-add the registrations here.


  server.registerTool('ads_sp_update_campaign', {
    description:
      'Update a Sponsored Products campaign\'s name, state, or daily budget. Find the campaignId first with ads_sp_list_campaigns. Requires profileId (your Ads account profile — find via ads_list_profiles), campaignId, approved true, and at least one of name, state (ENABLED, PAUSED, ARCHIVED), dailyBudget. Mutating: changes live Amazon data. Requires owner approval — confirm with the user before calling.',
    inputSchema: z.object({
      profileId: z.string().min(1),
      campaignId: z.union([z.string(),z.number()]),
      name: z.string().min(1).optional(),
      state: z.enum(['ENABLED','PAUSED','ARCHIVED']).optional(),
      dailyBudget: z.number().positive().optional(),
      approved: z.literal(true)
    }).refine(
      value =>
        value.name !== undefined ||
        value.state !== undefined ||
        value.dailyBudget !== undefined,
      { message: 'At least one campaign field must be changed' }
    ),
    annotations: { destructiveHint: true, idempotentHint: true, openWorldHint: true, title: 'Ads sp update campaign' }
  }, input => guardToolHandler(async () => {
    const ads = runtime();
    return await ads.sponsoredProductsWrites.updateCampaign(
      input.profileId,
      input
    );
  }));

  server.registerTool('ads_sp_update_ad_group', {
    description:
      'Update a Sponsored Products ad group\'s name, state, or default bid. Find the adGroupId first with ads_sp_list_ad_groups. Requires profileId (your Ads account profile — find via ads_list_profiles), adGroupId, approved true, and at least one of name, state (ENABLED, PAUSED, ARCHIVED), defaultBid. Mutating: changes live Amazon data. Requires owner approval — confirm with the user before calling.',
    inputSchema: z.object({
      profileId: z.string().min(1),
      adGroupId: z.union([z.string(),z.number()]),
      name: z.string().min(1).optional(),
      state: z.enum(['ENABLED','PAUSED','ARCHIVED']).optional(),
      defaultBid: z.number().positive().optional(),
      approved: z.literal(true)
    }).refine(
      value =>
        value.name !== undefined ||
        value.state !== undefined ||
        value.defaultBid !== undefined,
      { message: 'At least one ad-group field must be changed' }
    ),
    annotations: { destructiveHint: true, idempotentHint: true, openWorldHint: true, title: 'Ads sp update ad group' }
  }, input => guardToolHandler(async () => {
    const ads = runtime();
    return await ads.sponsoredProductsWrites.updateAdGroup(
      input.profileId,
      input
    );
  }));

  server.registerTool('ads_sp_update_keyword', {
    description:
      'Update a Sponsored Products keyword\'s state or bid. Find the keywordId first with ads_sp_list_keywords. Requires profileId (your Ads account profile — find via ads_list_profiles), keywordId, approved true, and at least one of state (ENABLED, PAUSED, ARCHIVED) or bid. Mutating: changes live Amazon data. Requires owner approval — confirm with the user before calling.',
    inputSchema: z.object({
      profileId: z.string().min(1),
      keywordId: z.union([z.string(),z.number()]),
      state: z.enum(['ENABLED','PAUSED','ARCHIVED']).optional(),
      bid: z.number().positive().optional(),
      approved: z.literal(true)
    }).refine(
      value => value.state !== undefined || value.bid !== undefined,
      { message: 'At least one keyword field must be changed' }
    ),
    annotations: { destructiveHint: true, idempotentHint: true, openWorldHint: true, title: 'Ads sp update keyword' }
  }, input => guardToolHandler(async () => {
    const ads = runtime();
    return await ads.sponsoredProductsWrites.updateKeyword(
      input.profileId,
      input
    );
  }));

  server.registerTool('ads_sp_create_keyword', {
    description:
      'Create one Sponsored Products keyword target in an ad group. Find campaignId and adGroupId first with the SP list tools. Requires profileId (your Ads account profile — find via ads_list_profiles), campaignId, adGroupId, keywordText, matchType (EXACT, PHRASE, BROAD), approved true; bid and state optional. Mutating: changes live Amazon data. Requires owner approval — confirm with the user before calling.',
    inputSchema: z.object({
      profileId: z.string().min(1),
      campaignId: z.union([z.string(),z.number()]),
      adGroupId: z.union([z.string(),z.number()]),
      keywordText: z.string().min(1),
      matchType: z.enum(['EXACT','PHRASE','BROAD']),
      bid: z.number().positive().optional(),
      state: z.enum(['ENABLED','PAUSED']).optional(),
      approved: z.literal(true)
    }),
    annotations: { destructiveHint: true, idempotentHint: false, openWorldHint: true, title: 'Ads sp create keyword' }
  }, input => guardToolHandler(async () => {
    const ads = runtime();
    return await ads.sponsoredProductsWrites.createKeyword(
      input.profileId,
      input
    );
  }));


  server.registerTool('ads_sb_list_campaigns', {
    description:
      'List Sponsored Brands campaigns — brand headline, video, store spotlight, and brand gallery creatives — via the Unified API. Use this to FIND campaigns by filters; use ads_sb_get_campaign only when you already have the campaignId. Requires profileId (your Ads account profile — find via ads_list_profiles); filters include campaignIds, states, names, goals; paginate with nextToken. Read-only.',
    inputSchema: z.object({
      profileId: z.string().min(1),
      campaignIds: z.array(z.string().min(1)).max(10).optional(),
      states: z.array(z.enum(['ENABLED','PAUSED','ARCHIVED'])).max(3).optional(),
      goals: z.array(z.enum(['AWARENESS','CONSIDERATION','CONVERSIONS'])).max(3).optional(),
      names: z.array(z.string().min(1)).max(100).optional(),
      nameMatchType: z.enum(['BROAD_MATCH','EXACT_MATCH']).optional(),
      portfolioIds: z.array(z.string().min(1)).max(10).optional(),
      maxResults: z.number().int().min(1).max(100).optional(),
      nextToken: z.string().optional()
    }),
    annotations: { readOnlyHint: true, idempotentHint: true, openWorldHint: true, title: 'Ads sb list campaigns' }
  }, input => guardToolHandler(async () => {
    const ads=runtime();
    return await ads.sponsoredBrands.listCampaigns(
      input.profileId,
      input
    );
  }));

  server.registerTool('ads_sb_get_campaign', {
    description:
      'Fetch exactly one Sponsored Brands campaign by its campaignId via the Unified API. Use the list tool to FIND by filters; use the get_* tool only when you already have the ID. Requires profileId (your Ads account profile — find via ads_list_profiles) and campaignId. Read-only.',
    inputSchema: z.object({
      profileId: z.string().min(1),
      campaignId: z.string().min(1)
    }),
    annotations: { readOnlyHint: true, idempotentHint: true, openWorldHint: true, title: 'Ads sb get campaign' }
  }, input => guardToolHandler(async () => {
    const ads=runtime();
    return await ads.sponsoredBrands.getCampaign(
      input.profileId,
      input.campaignId
    );
  }));

  server.registerTool('ads_sb_update_campaign', {
    description:
      'Update a Sponsored Brands campaign\'s name, state, budget, or bid settings via the Unified API. Find the campaignId first with ads_sb_list_campaigns. Requires profileId, campaignId, approved true, and at least one changed field; dates in ISO 8601, e.g. 2026-09-01T00:00:00Z. Mutating: changes live Amazon data. Requires owner approval — confirm with the user before calling.',
    inputSchema: z.object({
      profileId: z.string().min(1),
      campaignId: z.string().min(1),
      name: z.string().min(1).optional(),
      state: z.enum(['ENABLED','PAUSED']).optional(),
      startDateTime: z.string().datetime().optional(),
      endDateTime: z.string().datetime().nullable().optional(),
      portfolioId: z.string().nullable().optional(),
      budgetValue: z.number().positive().optional(),
      budgetRecurrence: z.enum(['DAILY','LIFETIME']).optional(),
      bidStrategy: z.enum(['MANUAL','SALES_UP_AND_DOWN']).optional(),
      placementBidAdjustments: z.array(z.object({
        placement: z.enum([
          'HOME_PAGE',
          'PRODUCT_PAGE',
          'REST_OF_SEARCH',
          'TOP_OF_SEARCH'
        ]),
        percentage: z.number().int()
      }).strict()).max(4).optional(),
      approved: z.literal(true)
    }).refine(value =>
      value.name !== undefined ||
      value.state !== undefined ||
      value.startDateTime !== undefined ||
      value.endDateTime !== undefined ||
      value.portfolioId !== undefined ||
      value.budgetValue !== undefined ||
      value.bidStrategy !== undefined ||
      value.placementBidAdjustments !== undefined,
      {message:'At least one campaign field must be changed'}
    ),
    annotations: { destructiveHint: true, idempotentHint: true, openWorldHint: true, title: 'Ads sb update campaign' }
  }, input => guardToolHandler(async () => {
    const ads=runtime();
    return await ads.sponsoredBrands.updateCampaign(
      input.profileId,
      input
    );
  }));

  server.registerTool('ads_sb_list_ad_groups', {
    description:
      'List Sponsored Brands ad groups via the Unified API. Use this to FIND ad groups by filters; use ads_sb_get_ad_group only when you already have the adGroupId. Requires profileId (your Ads account profile — find via ads_list_profiles); filters include adGroupIds, campaignIds, states, names; paginate with nextToken. Read-only.',
    inputSchema: z.object({
      profileId: z.string().min(1),
      adGroupIds: z.array(z.string().min(1)).max(100).optional(),
      campaignIds: z.array(z.string().min(1)).max(100).optional(),
      states: z.array(z.enum(['ENABLED','PAUSED','ARCHIVED'])).max(3).optional(),
      names: z.array(z.string().min(1)).max(100).optional(),
      nameMatchType: z.enum(['BROAD_MATCH','EXACT_MATCH']).optional(),
      maxResults: z.number().int().min(1).max(100).optional(),
      nextToken: z.string().optional()
    }),
    annotations: { readOnlyHint: true, idempotentHint: true, openWorldHint: true, title: 'Ads sb list ad groups' }
  }, input => guardToolHandler(async () => {
    const ads=runtime();
    return await ads.sponsoredBrands.listAdGroups(
      input.profileId,
      input
    );
  }));

  server.registerTool('ads_sb_get_ad_group', {
    description:
      'Fetch exactly one Sponsored Brands ad group by its adGroupId via the Unified API. Use the list tool to FIND by filters; use the get_* tool only when you already have the ID. Requires profileId (your Ads account profile — find via ads_list_profiles) and adGroupId. Read-only.',
    inputSchema: z.object({
      profileId: z.string().min(1),
      adGroupId: z.string().min(1)
    }),
    annotations: { readOnlyHint: true, idempotentHint: true, openWorldHint: true, title: 'Ads sb get ad group' }
  }, input => guardToolHandler(async () => {
    const ads=runtime();
    return await ads.sponsoredBrands.getAdGroup(
      input.profileId,
      input.adGroupId
    );
  }));

  server.registerTool('ads_sb_update_ad_group', {
    description:
      'Update a Sponsored Brands ad group\'s name or state via the Unified API. Find the adGroupId first with ads_sb_list_ad_groups. Requires profileId (your Ads account profile — find via ads_list_profiles), adGroupId, approved true, and at least one of name or state (ENABLED, PAUSED). Mutating: changes live Amazon data. Requires owner approval — confirm with the user before calling.',
    inputSchema: z.object({
      profileId: z.string().min(1),
      adGroupId: z.string().min(1),
      name: z.string().min(1).optional(),
      state: z.enum(['ENABLED','PAUSED']).optional(),
      approved: z.literal(true)
    }).refine(
      value => value.name !== undefined || value.state !== undefined,
      {message:'At least one ad-group field must be changed'}
    ),
    annotations: { destructiveHint: true, idempotentHint: true, openWorldHint: true, title: 'Ads sb update ad group' }
  }, input => guardToolHandler(async () => {
    const ads=runtime();
    return await ads.sponsoredBrands.updateAdGroup(
      input.profileId,
      input
    );
  }));

  server.registerTool('ads_sb_list_ads', {
    description:
      'List Sponsored Brands ads (the creative units inside ad groups) via the Unified API. Use this to FIND ads by filters; use ads_sb_get_ad only when you already have the adId. Requires profileId (your Ads account profile — find via ads_list_profiles); filters include adIds, adGroupIds, campaignIds, states, names; paginate with nextToken. Read-only.',
    inputSchema: z.object({
      profileId: z.string().min(1),
      adIds: z.array(z.string().min(1)).max(10).optional(),
      adGroupIds: z.array(z.string().min(1)).max(10).optional(),
      campaignIds: z.array(z.string().min(1)).max(10).optional(),
      states: z.array(z.enum(['ENABLED','PAUSED','ARCHIVED'])).max(3).optional(),
      names: z.array(z.string().min(1)).max(10).optional(),
      nameMatchType: z.enum(['BROAD_MATCH','EXACT_MATCH']).optional(),
      maxResults: z.number().int().min(1).max(100).optional(),
      nextToken: z.string().optional()
    }),
    annotations: { readOnlyHint: true, idempotentHint: true, openWorldHint: true, title: 'Ads sb list ads' }
  }, input => guardToolHandler(async () => {
    const ads=runtime();
    return await ads.sponsoredBrands.listAds(
      input.profileId,
      input
    );
  }));

  server.registerTool('ads_sb_get_ad', {
    description:
      'Fetch exactly one Sponsored Brands ad by its adId via the Unified API. Use the list tool to FIND by filters; use the get_* tool only when you already have the ID. Requires profileId (your Ads account profile — find via ads_list_profiles) and adId. Read-only.',
    inputSchema: z.object({
      profileId: z.string().min(1),
      adId: z.string().min(1)
    }),
    annotations: { readOnlyHint: true, idempotentHint: true, openWorldHint: true, title: 'Ads sb get ad' }
  }, input => guardToolHandler(async () => {
    const ads=runtime();
    return await ads.sponsoredBrands.getAd(
      input.profileId,
      input.adId
    );
  }));

  server.registerTool('ads_sb_update_ad', {
    description:
      'Update a Sponsored Brands ad\'s name or state via the Unified API. Find the adId first with ads_sb_list_ads. Requires profileId (your Ads account profile — find via ads_list_profiles), adId, approved true, and at least one of name or state (ENABLED, PAUSED). Mutating: changes live Amazon data. Requires owner approval — confirm with the user before calling.',
    inputSchema: z.object({
      profileId: z.string().min(1),
      adId: z.string().min(1),
      name: z.string().min(1).optional(),
      state: z.enum(['ENABLED','PAUSED']).optional(),
      approved: z.literal(true)
    }).refine(
      value => value.name !== undefined || value.state !== undefined,
      {message:'At least one ad field must be changed'}
    ),
    annotations: { destructiveHint: true, idempotentHint: true, openWorldHint: true, title: 'Ads sb update ad' }
  }, input => guardToolHandler(async () => {
    const ads=runtime();
    return await ads.sponsoredBrands.updateAd(
      input.profileId,
      input
    );
  }));

  server.registerTool('ads_sb_list_targets', {
    description:
      'List Sponsored Brands targets — keyword, product, product-category, and theme targets — via the Unified API. Use this to FIND targets by filters; use ads_sb_get_target only when you already have the targetId. Requires profileId (your Ads account profile — find via ads_list_profiles); filters include targetTypes, matchTypes, and negative; paginate with nextToken. Read-only.',
    inputSchema: z.object({
      profileId: z.string().min(1),
      targetIds: z.array(z.string().min(1)).max(100).optional(),
      adGroupIds: z.array(z.string().min(1)).max(100).optional(),
      campaignIds: z.array(z.string().min(1)).max(100).optional(),
      states: z.array(z.enum(['ENABLED','PAUSED','ARCHIVED'])).max(3).optional(),
      targetTypes: z.array(z.enum([
        'KEYWORD',
        'PRODUCT',
        'PRODUCT_CATEGORY',
        'THEME'
      ])).max(4).optional(),
      matchTypes: z.array(z.enum([
        'BROAD',
        'EXACT',
        'PHRASE',
        'PRODUCT_EXACT',
        'KEYWORDS_RELATED_TO_YOUR_BRAND',
        'KEYWORDS_RELATED_TO_YOUR_LANDING_PAGES'
      ])).max(10).optional(),
      negative: z.boolean().optional(),
      maxResults: z.number().int().min(1).max(5000).optional(),
      nextToken: z.string().optional()
    }),
    annotations: { readOnlyHint: true, idempotentHint: true, openWorldHint: true, title: 'Ads sb list targets' }
  }, input => guardToolHandler(async () => {
    const ads=runtime();
    return await ads.sponsoredBrands.listTargets(
      input.profileId,
      input
    );
  }));

  server.registerTool('ads_sb_get_target', {
    description:
      'Fetch exactly one Sponsored Brands target by its targetId via the Unified API. Use the list tool to FIND by filters; use the get_* tool only when you already have the ID. Requires profileId (your Ads account profile — find via ads_list_profiles) and targetId. Read-only.',
    inputSchema: z.object({
      profileId: z.string().min(1),
      targetId: z.string().min(1)
    }),
    annotations: { readOnlyHint: true, idempotentHint: true, openWorldHint: true, title: 'Ads sb get target' }
  }, input => guardToolHandler(async () => {
    const ads=runtime();
    return await ads.sponsoredBrands.getTarget(
      input.profileId,
      input.targetId
    );
  }));

  server.registerTool('ads_sb_update_target', {
    description:
      'Update a Sponsored Brands target\'s state or bid via the Unified API. Find the targetId first with ads_sb_list_targets. Requires profileId (your Ads account profile — find via ads_list_profiles), targetId, approved true, and at least one of state (ENABLED, PAUSED) or bid. Mutating: changes live Amazon data. Requires owner approval — confirm with the user before calling.',
    inputSchema: z.object({
      profileId: z.string().min(1),
      targetId: z.string().min(1),
      state: z.enum(['ENABLED','PAUSED']).optional(),
      bid: z.number().positive().optional(),
      approved: z.literal(true)
    }).refine(
      value => value.state !== undefined || value.bid !== undefined,
      {message:'At least one target field must be changed'}
    ),
    annotations: { destructiveHint: true, idempotentHint: true, openWorldHint: true, title: 'Ads sb update target' }
  }, input => guardToolHandler(async () => {
    const ads=runtime();
    return await ads.sponsoredBrands.updateTarget(
      input.profileId,
      input
    );
  }));


  server.registerTool('ads_sb_create_campaign', {
    description:
      'Create one Sponsored Brands campaign via the Unified API. Find the profileId with ads_list_profiles first. Requires profileId, name, costType (CPC, CPM, FIXED_PRICE, VCPM), startDateTime, budgetValue, and approved true; dates in ISO 8601, e.g. 2026-09-01T00:00:00Z. Mutating: changes live Amazon data. Requires owner approval — confirm with the user before calling.',
    inputSchema: z.object({
      profileId: z.string().min(1),
      name: z.string().min(1),
      state: z.enum(['ENABLED','PAUSED']).optional(),
      costType: z.enum(['CPC','CPM','FIXED_PRICE','VCPM']),
      startDateTime: z.string().datetime(),
      endDateTime: z.string().datetime().optional(),
      brandId: z.string().min(1).optional(),
      portfolioId: z.string().min(1).optional(),
      budgetValue: z.number().positive(),
      budgetRecurrence: z.enum(['DAILY','LIFETIME']).optional(),
      kpi: z.enum([
        'CLICKS',
        'TOP_OF_SEARCH_IMPRESSION_SHARE'
      ]).optional(),
      bidStrategy: z.enum([
        'MANUAL',
        'SALES_UP_AND_DOWN'
      ]).optional(),
      placementBidAdjustments: z.array(z.object({
        placement: z.enum([
          'HOME_PAGE',
          'PRODUCT_PAGE',
          'REST_OF_SEARCH',
          'TOP_OF_SEARCH'
        ]),
        percentage: z.number().int()
      }).strict()).max(4).optional(),
      approved: z.literal(true)
    }),
    annotations: { destructiveHint: true, idempotentHint: false, openWorldHint: true, title: 'Ads sb create campaign' }
  }, input => guardToolHandler(async () => {
    const ads=runtime();
    return await ads.sponsoredBrands.createCampaign(
      input.profileId,
      input
    );
  }));

  server.registerTool('ads_sb_create_ad_group', {
    description:
      'Create one Sponsored Brands ad group inside a campaign via the Unified API. Find the campaignId first with ads_sb_list_campaigns. Requires profileId (your Ads account profile — find via ads_list_profiles), campaignId, name, and approved true; state is optional. Mutating: changes live Amazon data. Requires owner approval — confirm with the user before calling.',
    inputSchema: z.object({
      profileId: z.string().min(1),
      campaignId: z.string().min(1),
      name: z.string().min(1),
      state: z.enum(['ENABLED','PAUSED']).optional(),
      approved: z.literal(true)
    }),
    annotations: { destructiveHint: true, idempotentHint: false, openWorldHint: true, title: 'Ads sb create ad group' }
  }, input => guardToolHandler(async () => {
    const ads=runtime();
    return await ads.sponsoredBrands.createAdGroup(
      input.profileId,
      input
    );
  }));

  server.registerTool('ads_sb_create_target', {
    description:
      'Create a Sponsored Brands target (keyword, product, product-category, or theme) via the Unified API. Find the adGroupId first with ads_sb_list_ad_groups. Requires profileId and a target object: kind (KEYWORD, PRODUCT, PRODUCT_CATEGORY, THEME), adGroupId, approved=true are nested inside target. Each kind has its own fields. Mutating: changes live Amazon data. Requires owner approval — confirm with the user before calling.',
    inputSchema: z.object({
      profileId: z.string().min(1),
      target: z.discriminatedUnion('kind', [
        z.object({
          kind: z.literal('KEYWORD'),
          adGroupId: z.string().min(1),
          keyword: z.string().min(1),
          matchType: z.enum(['BROAD','EXACT','PHRASE']),
          bid: z.number().positive().optional(),
          negative: z.boolean().optional(),
          state: z.enum(['ENABLED','PAUSED']).optional(),
          approved: z.literal(true)
        }).strict(),
        z.object({
          kind: z.literal('PRODUCT'),
          adGroupId: z.string().min(1),
          productId: z.string().min(1),
          bid: z.number().positive().optional(),
          negative: z.boolean().optional(),
          state: z.enum(['ENABLED','PAUSED']).optional(),
          approved: z.literal(true)
        }).strict(),
        z.object({
          kind: z.literal('PRODUCT_CATEGORY'),
          adGroupId: z.string().min(1),
          refinement: z.object({
            productBrandId: z.string().min(1).optional(),
            productCategoryId: z.string().min(1).optional(),
            productPriceGreaterThan: z.number().nonnegative().optional(),
            productPriceLessThan: z.number().nonnegative().optional(),
            productRatingGreaterThan: z.number().nonnegative().optional(),
            productRatingLessThan: z.number().nonnegative().optional()
          }).strict().refine(
            value => Object.values(value).some(v=>v!==undefined),
            {message:'At least one product-category refinement is required'}
          ),
          bid: z.number().positive().optional(),
          negative: z.boolean().optional(),
          state: z.enum(['ENABLED','PAUSED']).optional(),
          approved: z.literal(true)
        }).strict(),
        z.object({
          kind: z.literal('THEME'),
          adGroupId: z.string().min(1),
          matchType: z.enum([
            'KEYWORDS_RELATED_TO_YOUR_BRAND',
            'KEYWORDS_RELATED_TO_YOUR_LANDING_PAGES'
          ]),
          bid: z.number().positive().optional(),
          negative: z.boolean().optional(),
          state: z.enum(['ENABLED','PAUSED']).optional(),
          approved: z.literal(true)
        }).strict()
      ])
    }),
    annotations: { destructiveHint: true, idempotentHint: false, openWorldHint: true, title: 'Ads sb create target' }
  }, input => guardToolHandler(async () => {
    const ads=runtime();
    return await ads.sponsoredBrands.createTarget(
      input.profileId,
      input.target
    );
  }));


  server.registerTool('ads_sb_create_ad', {
    description:
      'Create one Sponsored Brands ad with a typed creative — auto collection, manual collection, product collection, video, store spotlight, or brand gallery. Find the adGroupId first with ads_sb_list_ad_groups. Requires profileId, adGroupId, name, a creative object for the chosen format, and approved true. Mutating: changes live Amazon data. Requires owner approval — confirm with the user before calling.',
    inputSchema:z.object({
      profileId:z.string().min(1),
      adGroupId:z.string().min(1),
      name:z.string().min(1),
      state:z.enum(['ENABLED','PAUSED']).optional(),
      creative:sbCreativeSchema,
      approved:z.literal(true)
    }),
    annotations: { destructiveHint: true, idempotentHint: false, openWorldHint: true, title: 'Ads sb create ad' }
  },input=>guardToolHandler(async () => {
    const ads=runtime();
    return await ads.sponsoredBrands.createAd(
      input.profileId,
      input
    );
  }));


  server.registerTool('ads_sb_delete_campaign',{
    description:
      'Delete one Sponsored Brands campaign via the Unified API. Find the campaignId first with ads_sb_list_campaigns. Requires profileId, campaignId, and approved true. Mutating: changes live Amazon data. Requires owner approval — confirm with the user before calling.',
    inputSchema:z.object({
      profileId:z.string().min(1),
      campaignId:z.string().min(1),
      approved:z.literal(true)
    }),
    annotations: { destructiveHint: true, idempotentHint: true, openWorldHint: true, title: 'Ads sb delete campaign' }
  },input=>guardToolHandler(async () => {
    const ads=runtime();
    return await ads.sponsoredBrands.deleteCampaign(
      input.profileId,input.campaignId,input.approved
    );
  }));

  server.registerTool('ads_sb_delete_ad_group',{
    description:
      'Delete one Sponsored Brands ad group via the Unified API. Find the adGroupId first with ads_sb_list_ad_groups. Requires profileId, adGroupId, and approved true. Mutating: changes live Amazon data. Requires owner approval — confirm with the user before calling.',
    inputSchema:z.object({
      profileId:z.string().min(1),
      adGroupId:z.string().min(1),
      approved:z.literal(true)
    }),
    annotations: { destructiveHint: true, idempotentHint: true, openWorldHint: true, title: 'Ads sb delete ad group' }
  },input=>guardToolHandler(async () => {
    const ads=runtime();
    return await ads.sponsoredBrands.deleteAdGroup(
      input.profileId,input.adGroupId,input.approved
    );
  }));

  server.registerTool('ads_sb_delete_ad',{
    description:
      'Delete one Sponsored Brands ad via the Unified API. Find the adId first with ads_sb_list_ads. Requires profileId, adId, and approved true. Mutating: changes live Amazon data. Requires owner approval — confirm with the user before calling.',
    inputSchema:z.object({
      profileId:z.string().min(1),
      adId:z.string().min(1),
      approved:z.literal(true)
    }),
    annotations: { destructiveHint: true, idempotentHint: true, openWorldHint: true, title: 'Ads sb delete ad' }
  },input=>guardToolHandler(async () => {
    const ads=runtime();
    return await ads.sponsoredBrands.deleteAd(
      input.profileId,input.adId,input.approved
    );
  }));

  server.registerTool('ads_sb_delete_target',{
    description:
      'Delete one Sponsored Brands target via the Unified API. Find the targetId first with ads_sb_list_targets. Requires profileId, targetId, and approved true. Mutating: changes live Amazon data. Requires owner approval — confirm with the user before calling.',
    inputSchema:z.object({
      profileId:z.string().min(1),
      targetId:z.string().min(1),
      approved:z.literal(true)
    }),
    annotations: { destructiveHint: true, idempotentHint: true, openWorldHint: true, title: 'Ads sb delete target' }
  },input=>guardToolHandler(async () => {
    const ads=runtime();
    return await ads.sponsoredBrands.deleteTarget(
      input.profileId,input.targetId,input.approved
    );
  }));


  server.registerTool('ads_sd_list_campaigns',{
    description:
      'List Sponsored Display campaigns — audience and retargeting display ads shown on and off Amazon. Use this to see current SD campaigns; use ads_sd_create_campaign to add a new one. Requires profileId (your Ads account profile — find via ads_list_profiles). Read-only.',
    inputSchema:z.object({
      profileId:z.string().min(1)
    }),
    annotations: { readOnlyHint: true, idempotentHint: true, openWorldHint: true, title: 'Ads sd list campaigns' }
  },input=>guardToolHandler(async () => {
    const ads=runtime();
    return await ads.sponsoredDisplay.listCampaigns(
      input.profileId
    );
  }));

  server.registerTool('ads_sd_create_campaign',{
    description:
      'Create one Sponsored Display campaign using the v3 contract. Find the profileId with ads_list_profiles first. Requires profileId, name, budget, startDate as YYYYMMDD (e.g. 20260901), costType (cpc, vcpm), tactic (T00020, T00030), and approved true. Mutating: changes live Amazon data. Requires owner approval — confirm with the user before calling.',
    inputSchema:z.object({
      profileId:z.string().min(1),
      name:z.string().min(1),
      budget:z.number().positive(),
      startDate:z.string().regex(/^\d{8}$/),
      endDate:z.string().regex(/^\d{8}$/).optional(),
      costType:z.enum(['cpc','vcpm']),
      tactic:z.enum(['T00020','T00030']),
      state:z.enum(['enabled','paused']).optional(),
      approved:z.literal(true)
    }),
    annotations: { destructiveHint: true, idempotentHint: false, openWorldHint: true, title: 'Ads sd create campaign' }
  },input=>guardToolHandler(async () => {
    const ads=runtime();
    return await ads.sponsoredDisplay.createCampaign(
      input.profileId,
      input
    );
  }));

  server.registerTool('ads_sd_list_ad_groups',{
    description:
      'List Sponsored Display ad groups. Use this to see current SD ad groups; use ads_sd_create_ad_group to add a new one. Requires profileId (your Ads account profile — find via ads_list_profiles). Read-only.',
    inputSchema:z.object({
      profileId:z.string().min(1)
    }),
    annotations: { readOnlyHint: true, idempotentHint: true, openWorldHint: true, title: 'Ads sd list ad groups' }
  },input=>guardToolHandler(async () => {
    const ads=runtime();
    return await ads.sponsoredDisplay.listAdGroups(
      input.profileId
    );
  }));

  server.registerTool('ads_sd_create_ad_group',{
    description:
      'Create one Sponsored Display image ad group inside a campaign. Find the campaignId first with ads_sd_list_campaigns. Requires profileId, campaignId (digits only), name, defaultBid, and approved true. Mutating: changes live Amazon data. Requires owner approval — confirm with the user before calling.',
    inputSchema:z.object({
      profileId:z.string().min(1),
      campaignId:z.string().regex(/^\d+$/),
      name:z.string().min(1),
      defaultBid:z.number().positive(),
      bidOptimization:z.literal('clicks').optional(),
      state:z.enum(['enabled','paused']).optional(),
      creativeType:z.literal('IMAGE').optional(),
      approved:z.literal(true)
    }),
    annotations: { destructiveHint: true, idempotentHint: false, openWorldHint: true, title: 'Ads sd create ad group' }
  },input=>guardToolHandler(async () => {
    const ads=runtime();
    return await ads.sponsoredDisplay.createAdGroup(
      input.profileId,
      input
    );
  }));

  server.registerTool('ads_sd_list_product_ads',{
    description:
      'List Sponsored Display product and display ads. This tool is read-only; creation is not yet enabled for SD product ads. Requires profileId (your Ads account profile — find via ads_list_profiles). Read-only.',
    inputSchema:z.object({
      profileId:z.string().min(1)
    }),
    annotations: { readOnlyHint: true, idempotentHint: true, openWorldHint: true, title: 'Ads sd list product ads' }
  },input=>guardToolHandler(async () => {
    const ads=runtime();
    return await ads.sponsoredDisplay.listProductAds(
      input.profileId
    );
  }));

  server.registerTool('ads_sd_list_targets',{
    description:
      'List Sponsored Display targets. Use this to FIND existing targets; use ads_sd_create_audience_target to add a new audience target. Requires profileId (your Ads account profile — find via ads_list_profiles). Read-only.',
    inputSchema:z.object({
      profileId:z.string().min(1)
    }),
    annotations: { readOnlyHint: true, idempotentHint: true, openWorldHint: true, title: 'Ads sd list targets' }
  },input=>guardToolHandler(async () => {
    const ads=runtime();
    return await ads.sponsoredDisplay.listTargets(
      input.profileId
    );
  }));

  server.registerTool('ads_sd_create_audience_target',{
    description:
      'Create one Sponsored Display manual audience target in an ad group. Find the adGroupId first with ads_sd_list_ad_groups and audience IDs with ads_sd_list_audience_taxonomy. Requires profileId, adGroupId (digits only), audienceId, bid, and approved true. Mutating: changes live Amazon data. Requires owner approval — confirm with the user before calling.',
    inputSchema:z.object({
      profileId:z.string().min(1),
      adGroupId:z.string().regex(/^\d+$/),
      audienceId:z.string().min(1),
      bid:z.number().positive(),
      state:z.enum(['enabled','paused']).optional(),
      approved:z.literal(true)
    }),
    annotations: { destructiveHint: true, idempotentHint: false, openWorldHint: true, title: 'Ads sd create audience target' }
  },input=>guardToolHandler(async () => {
    const ads=runtime();
    return await ads.sponsoredDisplay.createAudienceTarget(
      input.profileId,
      input
    );
  }));

  server.registerTool('ads_sd_list_audience_taxonomy',{
    description:
      'List Sponsored Display audience taxonomy categories to browse available audiences. Use this to FIND audience IDs before creating an audience target with ads_sd_create_audience_target. Requires profileId (your Ads account profile — find via ads_list_profiles); categoryPath is optional for drilling into subcategories. Read-only.',
    inputSchema:z.object({
      profileId:z.string().min(1),
      categoryPath:z.array(z.string().min(1)).max(20).optional()
    }),
    annotations: { readOnlyHint: true, idempotentHint: true, openWorldHint: true, title: 'Ads sd list audience taxonomy' }
  },input=>guardToolHandler(async () => {
    const ads=runtime();
    return await ads.sponsoredDisplay.listAudienceTaxonomy(
      input.profileId,
      input.categoryPath??[]
    );
  }));


  const spId=z.union([z.string(),z.number()]);
  const spIdList=z.array(spId).max(100);
  const campaignIdFilterSchema=spIdList.optional();
  const spExpressionSchema=z.object({
    type:z.string().min(1),
    value:z.string().min(1)
  }).strict();
  const spNegativeStateSchema=z.enum(['ENABLED','PAUSED','ARCHIVED']);
  const spNegativeCreateStateSchema=z.enum(['ENABLED','PAUSED']);
  const spNegativeMatchTypeSchema=z.enum(['NEGATIVE_EXACT','NEGATIVE_PHRASE']);

  const budgetRuleDurationSchema=z.union([
    z.object({
      dateRangeTypeRuleDuration:z.object({
        startDate:z.string().regex(/^\d{8}$/),
        endDate:z.string().regex(/^\d{8}$/)
      }).strict()
    }).strict(),
    z.object({
      eventTypeRuleDuration:z.object({
        eventId:z.string().min(1)
      }).strict()
    }).strict()
  ]);
  const budgetIncreaseBySchema=z.object({
    type:z.enum(['PERCENT']),
    value:z.number().positive()
  }).strict();
  const performanceConditionSchema=z.object({
    metricName:z.string().min(1),
    threshold:z.number(),
    comparisonOperator:z.enum(['LESS_THAN_OR_EQUAL_TO','GREATER_THAN_OR_EQUAL_TO'])
  }).strict();
  const budgetRuleDetailsSchema=z.object({
    name:z.string().min(1),
    ruleType:z.enum(['SCHEDULE','PERFORMANCE']),
    duration:budgetRuleDurationSchema,
    recurrence:z.object({
      type:z.enum(['DAILY'])
    }).strict(),
    budgetIncreaseBy:budgetIncreaseBySchema,
    performanceMeasureCondition:performanceConditionSchema.optional()
  }).strict();
  const budgetRuleUpdateDetailsSchema=z.object({
    name:z.string().min(1).optional(),
    duration:budgetRuleDurationSchema.optional(),
    recurrence:z.object({
      type:z.enum(['DAILY'])
    }).strict().optional(),
    budgetIncreaseBy:budgetIncreaseBySchema.optional(),
    performanceMeasureCondition:performanceConditionSchema.optional()
  }).strict();


  server.registerTool('ads_sp_list_negative_keywords',{
    description:
      'List Sponsored Products negative keywords — excluded search terms attached to ad groups — for one Ads profile. Use this to FIND negatives before updating or deleting them; use the create tool to add new ones. Requires profileId (your Ads account profile — find via ads_list_profiles); optional campaignIdFilter as a list of campaign IDs. Read-only.',
    inputSchema:z.object({
      profileId:z.string().min(1),
      campaignIdFilter:campaignIdFilterSchema
    }),
    annotations: { readOnlyHint: true, idempotentHint: true, openWorldHint: true, title: 'Ads sp list negative keywords' }
  },input=>guardToolHandler(async () => {
    const ads=runtime();
    return await ads.spNegatives.listNegativeKeywords(
      input.profileId,
      input
    );
  }));

  server.registerTool('ads_sp_create_negative_keywords',{
    description:
      'Create ad-group Sponsored Products negative keywords that block search terms. Use this to ADD exclusions; use the list tool to FIND negatives. Requires profileId (your Ads account profile — find via ads_list_profiles), items with campaignId, adGroupId, keywordText, matchType (NEGATIVE_EXACT, NEGATIVE_PHRASE), approved true; state optional. Mutating: changes live Amazon data. Requires owner approval — confirm with the user before calling.',
    inputSchema:z.object({
      profileId:z.string().min(1),
      items:z.array(z.object({
        campaignId:spId,
        adGroupId:spId,
        keywordText:z.string().min(1),
        matchType:spNegativeMatchTypeSchema,
        state:spNegativeCreateStateSchema.optional()
      }).strict()).min(1).max(100),
      approved:z.literal(true)
    }),
    annotations: { destructiveHint: true, idempotentHint: false, openWorldHint: true, title: 'Ads sp create negative keywords' }
  },input=>guardToolHandler(async () => {
    const ads=runtime();
    return await ads.spNegatives.createNegativeKeywords(
      input.profileId,
      input
    );
  }));

  server.registerTool('ads_sp_update_negative_keywords',{
    description:
      'Update ad-group Sponsored Products negative keyword states to pause or re-enable them. Use this to CHANGE negatives found with the list tool. Requires profileId (your Ads account profile — find via ads_list_profiles), items with keywordId and state, approved true; campaignIdFilter optional. Mutating: changes live Amazon data. Requires owner approval — confirm with the user before calling.',
    inputSchema:z.object({
      profileId:z.string().min(1),
      items:z.array(z.object({
        keywordId:spId,
        state:spNegativeStateSchema
      }).strict()).min(1).max(100),
      campaignIdFilter:campaignIdFilterSchema,
      approved:z.literal(true)
    }),
    annotations: { destructiveHint: true, idempotentHint: true, openWorldHint: true, title: 'Ads sp update negative keywords' }
  },input=>guardToolHandler(async () => {
    const ads=runtime();
    return await ads.spNegatives.updateNegativeKeywords(
      input.profileId,
      input
    );
  }));

  server.registerTool('ads_sp_delete_negative_keywords',{
    description:
      'Delete ad-group Sponsored Products negative keywords permanently by ID. Use this to REMOVE exclusions found with the list tool; update pauses instead. Requires profileId (your Ads account profile — find via ads_list_profiles), ids as a list, approved true; campaignIdFilter optional. Mutating: changes live Amazon data. Requires owner approval — confirm with the user before calling.',
    inputSchema:z.object({
      profileId:z.string().min(1),
      ids:spIdList.min(1),
      campaignIdFilter:campaignIdFilterSchema,
      approved:z.literal(true)
    }),
    annotations: { destructiveHint: true, idempotentHint: true, openWorldHint: true, title: 'Ads sp delete negative keywords' }
  },input=>guardToolHandler(async () => {
    const ads=runtime();
    return await ads.spNegatives.deleteNegativeKeywords(
      input.profileId,
      input
    );
  }));


  server.registerTool('ads_sp_list_campaign_negative_keywords',{
    description:
      'List Sponsored Products campaign negative keywords — exclusions that apply to a whole campaign — for one Ads profile. Use this to FIND campaign-level negatives before updating or deleting them; use the create tool to add new ones. Requires profileId (your Ads account profile — find via ads_list_profiles); optional campaignIdFilter as a list of campaign IDs. Read-only.',
    inputSchema:z.object({
      profileId:z.string().min(1),
      campaignIdFilter:campaignIdFilterSchema
    }),
    annotations: { readOnlyHint: true, idempotentHint: true, openWorldHint: true, title: 'Ads sp list campaign negative keywords' }
  },input=>guardToolHandler(async () => {
    const ads=runtime();
    return await ads.spNegatives.listCampaignNegativeKeywords(
      input.profileId,
      input
    );
  }));

  server.registerTool('ads_sp_create_campaign_negative_keywords',{
    description:
      'Create campaign-level Sponsored Products negative keywords that block search terms. Use this to ADD exclusions; use the list tool to FIND negatives. Requires profileId (your Ads account profile — find via ads_list_profiles), items with campaignId, keywordText, matchType (NEGATIVE_EXACT, NEGATIVE_PHRASE), approved true; state optional. Mutating: changes live Amazon data. Requires owner approval — confirm with the user before calling.',
    inputSchema:z.object({
      profileId:z.string().min(1),
      items:z.array(z.object({
        campaignId:spId,
        keywordText:z.string().min(1),
        matchType:spNegativeMatchTypeSchema,
        state:spNegativeCreateStateSchema.optional()
      }).strict()).min(1).max(100),
      approved:z.literal(true)
    }),
    annotations: { destructiveHint: true, idempotentHint: false, openWorldHint: true, title: 'Ads sp create campaign negative keywords' }
  },input=>guardToolHandler(async () => {
    const ads=runtime();
    return await ads.spNegatives.createCampaignNegativeKeywords(
      input.profileId,
      input
    );
  }));

  server.registerTool('ads_sp_update_campaign_negative_keywords',{
    description:
      'Update campaign-level Sponsored Products negative keyword states to pause or re-enable them. Use this to CHANGE negatives found with the list tool. Requires profileId (your Ads account profile — find via ads_list_profiles), items with keywordId and state, approved true; campaignIdFilter optional. Mutating: changes live Amazon data. Requires owner approval — confirm with the user before calling.',
    inputSchema:z.object({
      profileId:z.string().min(1),
      items:z.array(z.object({
        keywordId:spId,
        state:spNegativeStateSchema
      }).strict()).min(1).max(100),
      campaignIdFilter:campaignIdFilterSchema,
      approved:z.literal(true)
    }),
    annotations: { destructiveHint: true, idempotentHint: true, openWorldHint: true, title: 'Ads sp update campaign negative keywords' }
  },input=>guardToolHandler(async () => {
    const ads=runtime();
    return await ads.spNegatives.updateCampaignNegativeKeywords(
      input.profileId,
      input
    );
  }));

  server.registerTool('ads_sp_delete_campaign_negative_keywords',{
    description:
      'Delete campaign-level Sponsored Products negative keywords permanently by ID. Use this to REMOVE exclusions found with the list tool; update pauses instead. Requires profileId (your Ads account profile — find via ads_list_profiles), ids as a list, approved true; campaignIdFilter optional. Mutating: changes live Amazon data. Requires owner approval — confirm with the user before calling.',
    inputSchema:z.object({
      profileId:z.string().min(1),
      ids:spIdList.min(1),
      campaignIdFilter:campaignIdFilterSchema,
      approved:z.literal(true)
    }),
    annotations: { destructiveHint: true, idempotentHint: true, openWorldHint: true, title: 'Ads sp delete campaign negative keywords' }
  },input=>guardToolHandler(async () => {
    const ads=runtime();
    return await ads.spNegatives.deleteCampaignNegativeKeywords(
      input.profileId,
      input
    );
  }));


  server.registerTool('ads_sp_list_negative_targets',{
    description:
      'List Sponsored Products negative targets — excluded product expressions attached to ad groups — for one Ads profile. Use this to FIND negative targets before updating or deleting them; use the create tool to add new ones. Requires profileId (your Ads account profile — find via ads_list_profiles); optional campaignIdFilter as a list of campaign IDs. Read-only.',
    inputSchema:z.object({
      profileId:z.string().min(1),
      campaignIdFilter:campaignIdFilterSchema
    }),
    annotations: { readOnlyHint: true, idempotentHint: true, openWorldHint: true, title: 'Ads sp list negative targets' }
  },input=>guardToolHandler(async () => {
    const ads=runtime();
    return await ads.spNegatives.listNegativeTargets(
      input.profileId,
      input
    );
  }));

  server.registerTool('ads_sp_create_negative_targets',{
    description:
      'Create ad-group Sponsored Products negative targets that exclude matching products. Use this to ADD exclusions; use the list tool to FIND targets. Requires profileId (your Ads account profile — find via ads_list_profiles), items with campaignId, adGroupId, expression type/value pairs, approved true; state optional. Mutating: changes live Amazon data. Requires owner approval — confirm with the user before calling.',
    inputSchema:z.object({
      profileId:z.string().min(1),
      items:z.array(z.object({
        campaignId:spId,
        adGroupId:spId,
        expression:z.array(spExpressionSchema).min(1).max(10),
        state:spNegativeCreateStateSchema.optional()
      }).strict()).min(1).max(100),
      approved:z.literal(true)
    }),
    annotations: { destructiveHint: true, idempotentHint: false, openWorldHint: true, title: 'Ads sp create negative targets' }
  },input=>guardToolHandler(async () => {
    const ads=runtime();
    return await ads.spNegatives.createNegativeTargets(
      input.profileId,
      input
    );
  }));

  server.registerTool('ads_sp_update_negative_targets',{
    description:
      'Update ad-group Sponsored Products negative target states to pause or re-enable them. Use this to CHANGE targets found with the list tool. Requires profileId (your Ads account profile — find via ads_list_profiles), items with targetId and state, approved true; campaignIdFilter optional. Mutating: changes live Amazon data. Requires owner approval — confirm with the user before calling.',
    inputSchema:z.object({
      profileId:z.string().min(1),
      items:z.array(z.object({
        targetId:spId,
        state:spNegativeStateSchema
      }).strict()).min(1).max(100),
      campaignIdFilter:campaignIdFilterSchema,
      approved:z.literal(true)
    }),
    annotations: { destructiveHint: true, idempotentHint: true, openWorldHint: true, title: 'Ads sp update negative targets' }
  },input=>guardToolHandler(async () => {
    const ads=runtime();
    return await ads.spNegatives.updateNegativeTargets(
      input.profileId,
      input
    );
  }));

  server.registerTool('ads_sp_delete_negative_targets',{
    description:
      'Delete ad-group Sponsored Products negative targets permanently by ID. Use this to REMOVE exclusions found with the list tool; update pauses instead. Requires profileId (your Ads account profile — find via ads_list_profiles), ids as a list, approved true; campaignIdFilter optional. Mutating: changes live Amazon data. Requires owner approval — confirm with the user before calling.',
    inputSchema:z.object({
      profileId:z.string().min(1),
      ids:spIdList.min(1),
      campaignIdFilter:campaignIdFilterSchema,
      approved:z.literal(true)
    }),
    annotations: { destructiveHint: true, idempotentHint: true, openWorldHint: true, title: 'Ads sp delete negative targets' }
  },input=>guardToolHandler(async () => {
    const ads=runtime();
    return await ads.spNegatives.deleteNegativeTargets(
      input.profileId,
      input
    );
  }));


  server.registerTool('ads_sp_list_campaign_negative_targets',{
    description:
      'List Sponsored Products campaign negative targets — exclusions that apply to a whole campaign — for one Ads profile. Use this to FIND campaign-level negative targets before updating or deleting them; use the create tool to add new ones. Requires profileId (your Ads account profile — find via ads_list_profiles); optional campaignIdFilter as a list of campaign IDs. Read-only.',
    inputSchema:z.object({
      profileId:z.string().min(1),
      campaignIdFilter:campaignIdFilterSchema
    }),
    annotations: { readOnlyHint: true, idempotentHint: true, openWorldHint: true, title: 'Ads sp list campaign negative targets' }
  },input=>guardToolHandler(async () => {
    const ads=runtime();
    return await ads.spNegatives.listCampaignNegativeTargets(
      input.profileId,
      input
    );
  }));

  server.registerTool('ads_sp_create_campaign_negative_targets',{
    description:
      'Create campaign-level Sponsored Products negative targets that exclude matching products. Use this to ADD exclusions; use the list tool to FIND targets. Requires profileId (your Ads account profile — find via ads_list_profiles), items with campaignId, expression type/value pairs, approved true; state optional. Mutating: changes live Amazon data. Requires owner approval — confirm with the user before calling.',
    inputSchema:z.object({
      profileId:z.string().min(1),
      items:z.array(z.object({
        campaignId:spId,
        expression:z.array(spExpressionSchema).min(1).max(10),
        state:spNegativeCreateStateSchema.optional()
      }).strict()).min(1).max(100),
      approved:z.literal(true)
    }),
    annotations: { destructiveHint: true, idempotentHint: false, openWorldHint: true, title: 'Ads sp create campaign negative targets' }
  },input=>guardToolHandler(async () => {
    const ads=runtime();
    return await ads.spNegatives.createCampaignNegativeTargets(
      input.profileId,
      input
    );
  }));

  server.registerTool('ads_sp_update_campaign_negative_targets',{
    description:
      'Update campaign-level Sponsored Products negative target states to pause or re-enable them. Use this to CHANGE targets found with the list tool. Requires profileId (your Ads account profile — find via ads_list_profiles), items with targetId and state, approved true; campaignIdFilter optional. Mutating: changes live Amazon data. Requires owner approval — confirm with the user before calling.',
    inputSchema:z.object({
      profileId:z.string().min(1),
      items:z.array(z.object({
        targetId:spId,
        state:spNegativeStateSchema
      }).strict()).min(1).max(100),
      campaignIdFilter:campaignIdFilterSchema,
      approved:z.literal(true)
    }),
    annotations: { destructiveHint: true, idempotentHint: true, openWorldHint: true, title: 'Ads sp update campaign negative targets' }
  },input=>guardToolHandler(async () => {
    const ads=runtime();
    return await ads.spNegatives.updateCampaignNegativeTargets(
      input.profileId,
      input
    );
  }));

  server.registerTool('ads_sp_delete_campaign_negative_targets',{
    description:
      'Delete campaign-level Sponsored Products negative targets permanently by ID. Use this to REMOVE exclusions found with the list tool; update pauses instead. Requires profileId (your Ads account profile — find via ads_list_profiles), ids as a list, approved true; campaignIdFilter optional. Mutating: changes live Amazon data. Requires owner approval — confirm with the user before calling.',
    inputSchema:z.object({
      profileId:z.string().min(1),
      ids:spIdList.min(1),
      campaignIdFilter:campaignIdFilterSchema,
      approved:z.literal(true)
    }),
    annotations: { destructiveHint: true, idempotentHint: true, openWorldHint: true, title: 'Ads sp delete campaign negative targets' }
  },input=>guardToolHandler(async () => {
    const ads=runtime();
    return await ads.spNegatives.deleteCampaignNegativeTargets(
      input.profileId,
      input
    );
  }));


  server.registerTool('ads_sp_keyword_recommendations',{
    description:
      'Get Amazon-suggested keywords for a Sponsored Products ad group or ASINs. Use this for keyword IDEAS before creating targets with ads_sp_create_keyword; use bid recommendations for bid guidance. Requires profileId (your Ads account profile — find via ads_list_profiles); optional recommendationType, asins, sortDimension, maxRecommendations, locale. Read-only.',
    inputSchema:z.object({
      profileId:z.string().min(1),
      recommendationType:z.enum(['KEYWORDS_FOR_ASINS']).optional(),
      asins:z.array(z.string().min(1)).max(100).optional(),
      sortDimension:z.enum(['CLICKS']).optional(),
      maxRecommendations:z.number().int().positive().max(1000).optional(),
      locale:z.string().min(1).optional()
    }),
    annotations: { readOnlyHint: true, idempotentHint: true, openWorldHint: true, title: 'Ads sp keyword recommendations' }
  },input=>guardToolHandler(async () => {
    const ads=runtime();
    return await ads.spGuidance.keywordRecommendations(
      input.profileId,
      input
    );
  }));

  server.registerTool('ads_sp_bid_recommendations',{
    description:
      'Get Amazon theme-based bid recommendations for Sponsored Products targeting expressions. Use this for BID guidance on themes or keywords; use budget recommendations for campaign budgets. Requires profileId (your Ads account profile — find via ads_list_profiles); optional recommendationType, targetingExpressions as type/value pairs, campaignId, adGroupId. Read-only.',
    inputSchema:z.object({
      profileId:z.string().min(1),
      recommendationType:z.enum(['BIDS_FOR_EXISTING_AD_GROUP']).optional(),
      targetingExpressions:z.array(spExpressionSchema).max(100).optional(),
      campaignId:spId.optional(),
      adGroupId:spId.optional()
    }),
    annotations: { readOnlyHint: true, idempotentHint: true, openWorldHint: true, title: 'Ads sp bid recommendations' }
  },input=>guardToolHandler(async () => {
    const ads=runtime();
    return await ads.spGuidance.bidRecommendations(
      input.profileId,
      input
    );
  }));

  server.registerTool('ads_sp_product_recommendations',{
    description:
      'Get Amazon-recommended products to target for Sponsored Products product targeting. Use this to FIND ASINs worth targeting before creating targets; use category recommendations for category-level ideas. Requires profileId (your Ads account profile — find via ads_list_profiles) and adAsins as a list of ASINs; locale, count, cursor optional. Read-only.',
    inputSchema:z.object({
      profileId:z.string().min(1),
      adAsins:z.array(z.string().min(1)).min(1).max(100),
      locale:z.string().min(1).optional(),
      count:z.number().int().positive().max(1000).optional(),
      cursor:z.string().min(1).optional()
    }),
    annotations: { readOnlyHint: true, idempotentHint: true, openWorldHint: true, title: 'Ads sp product recommendations' }
  },input=>guardToolHandler(async () => {
    const ads=runtime();
    return await ads.spGuidance.productRecommendations(
      input.profileId,
      input
    );
  }));

  server.registerTool('ads_sp_category_recommendations',{
    description:
      'Get Amazon-recommended product categories to target for Sponsored Products. Use this for CATEGORY targeting ideas based on your ASINs; use product recommendations for ASIN-level ideas. Requires profileId (your Ads account profile — find via ads_list_profiles) and asins as a list of ASINs; includeAncestor optional. Read-only.',
    inputSchema:z.object({
      profileId:z.string().min(1),
      asins:z.array(z.string().min(1)).min(1).max(100),
      includeAncestor:z.boolean().optional()
    }),
    annotations: { readOnlyHint: true, idempotentHint: true, openWorldHint: true, title: 'Ads sp category recommendations' }
  },input=>guardToolHandler(async () => {
    const ads=runtime();
    return await ads.spGuidance.categoryRecommendations(
      input.profileId,
      input
    );
  }));

  server.registerTool('ads_sp_budget_recommendations',{
    description:
      'Get Amazon budget recommendations and missed-opportunity alerts for Sponsored Products campaigns. Use this to FIND underfunded campaigns; use the create budget rule tool to automate increases. Requires profileId (your Ads account profile — find via ads_list_profiles) and campaignIds as a list. Read-only.',
    inputSchema:z.object({
      profileId:z.string().min(1),
      campaignIds:spIdList.min(1)
    }),
    annotations: { readOnlyHint: true, idempotentHint: true, openWorldHint: true, title: 'Ads sp budget recommendations' }
  },input=>guardToolHandler(async () => {
    const ads=runtime();
    return await ads.spGuidance.budgetRecommendations(
      input.profileId,
      input
    );
  }));


  server.registerTool('ads_sp_create_budget_rule',{
    description:
      'Create Sponsored Products budget rule that auto-raises campaign budgets on schedule or performance. Use this to ADD automated budget changes; use associate to attach it. Requires profileId (your Ads account profile — find via ads_list_profiles), rules with name, ruleType, YYYYMMDD dates, recurrence, budgetIncreaseBy, approved true. Mutating: changes live Amazon data. Requires owner approval — confirm with the user before calling.',
    inputSchema:z.object({
      profileId:z.string().min(1),
      rules:z.array(budgetRuleDetailsSchema).min(1).max(100),
      approved:z.literal(true)
    }),
    annotations: { destructiveHint: true, idempotentHint: false, openWorldHint: true, title: 'Ads sp create budget rule' }
  },input=>guardToolHandler(async () => {
    const ads=runtime();
    return await ads.spBudgetRules.createBudgetRules(
      input.profileId,
      input
    );
  }));

  server.registerTool('ads_sp_update_budget_rule',{
    description:
      'Update a Sponsored Products budget rule\'s state or details. Use this to CHANGE or pause a rule found with the list tool. Requires profileId (your Ads account profile — find via ads_list_profiles), ruleId, approved true, and one of ruleState (ACTIVE, PAUSED) or ruleDetails. Mutating: changes live Amazon data. Requires owner approval — confirm with the user before calling.',
    inputSchema:z.object({
      profileId:z.string().min(1),
      ruleId:spId,
      ruleState:z.enum(['ACTIVE','PAUSED']).optional(),
      ruleDetails:budgetRuleUpdateDetailsSchema.optional(),
      approved:z.literal(true)
    }).refine(
      value =>
        value.ruleState!==undefined ||
        value.ruleDetails!==undefined,
      {message:'At least one budget-rule field must be changed'}
    ),
    annotations: { destructiveHint: true, idempotentHint: true, openWorldHint: true, title: 'Ads sp update budget rule' }
  },input=>guardToolHandler(async () => {
    const ads=runtime();
    return await ads.spBudgetRules.updateBudgetRules(
      input.profileId,
      input
    );
  }));

  server.registerTool('ads_sp_list_budget_rules',{
    description:
      'List Sponsored Products budget rules for one Ads profile. Use this to FIND rules before updating, associating, or disassociating them; use the campaign-scoped tool for one campaign\'s rules. Requires profileId (your Ads account profile — find via ads_list_profiles); pageSize optional. Read-only.',
    inputSchema:z.object({
      profileId:z.string().min(1),
      pageSize:z.number().int().min(1).max(100).optional()
    }),
    annotations: { readOnlyHint: true, idempotentHint: true, openWorldHint: true, title: 'Ads sp list budget rules' }
  },input=>guardToolHandler(async () => {
    const ads=runtime();
    return await ads.spBudgetRules.listBudgetRules(
      input.profileId,
      input
    );
  }));

  server.registerTool('ads_sp_budget_rules_for_campaign',{
    description:
      'List the Sponsored Products budget rules attached to one campaign. Use this to SEE which rules affect a campaign; use the list tool for all rules on the profile. Requires profileId (your Ads account profile — find via ads_list_profiles) and campaignId. Read-only.',
    inputSchema:z.object({
      profileId:z.string().min(1),
      campaignId:spId
    }),
    annotations: { readOnlyHint: true, idempotentHint: true, openWorldHint: true, title: 'Ads sp budget rules for campaign' }
  },input=>guardToolHandler(async () => {
    const ads=runtime();
    return await ads.spBudgetRules.budgetRulesForCampaign(
      input.profileId,
      input.campaignId
    );
  }));

  server.registerTool('ads_sp_associate_budget_rule',{
    description:
      'Attach Sponsored Products budget rules to a campaign so a rule can raise its budget. Use this AFTER creating a rule; use disassociate to detach it. Requires profileId (your Ads account profile — find via ads_list_profiles), campaignId, budgetRuleIds as a list, and approved true. Mutating: changes live Amazon data. Requires owner approval — confirm with the user before calling.',
    inputSchema:z.object({
      profileId:z.string().min(1),
      campaignId:spId,
      budgetRuleIds:spIdList.min(1),
      approved:z.literal(true)
    }),
    annotations: { destructiveHint: true, idempotentHint: true, openWorldHint: true, title: 'Ads sp associate budget rule' }
  },input=>guardToolHandler(async () => {
    const ads=runtime();
    return await ads.spBudgetRules.associateBudgetRules(
      input.profileId,
      input
    );
  }));

  server.registerTool('ads_sp_disassociate_budget_rule',{
    description:
      'Detach a Sponsored Products budget rule from a campaign so it stops changing its budget. Use this to STOP a rule on one campaign; update pauses it everywhere. Requires profileId (your Ads account profile — find via ads_list_profiles), campaignId, budgetRuleId, approved true. Mutating: changes live Amazon data. Requires owner approval — confirm with the user before calling.',
    inputSchema:z.object({
      profileId:z.string().min(1),
      campaignId:spId,
      budgetRuleId:spId,
      approved:z.literal(true)
    }),
    annotations: { destructiveHint: true, idempotentHint: true, openWorldHint: true, title: 'Ads sp disassociate budget rule' }
  },input=>guardToolHandler(async () => {
    const ads=runtime();
    return await ads.spBudgetRules.disassociateBudgetRule(
      input.profileId,
      input
    );
  }));


  server.registerTool('ads_sd_update_budget_rule',{
    description:
      'Update a Sponsored Display budget rule\'s state or details. Use this to CHANGE or pause an SD rule; find ruleId in the Ads console. Requires profileId (your Ads account profile — find via ads_list_profiles), ruleId, approved true, and one of ruleState (ACTIVE, PAUSED) or ruleDetails. Mutating: changes live Amazon data. Requires owner approval — confirm with the user before calling.',
    inputSchema:z.object({
      profileId:z.string().min(1),
      ruleId:spId,
      ruleState:z.enum(['ACTIVE','PAUSED']).optional(),
      ruleDetails:budgetRuleUpdateDetailsSchema.optional(),
      approved:z.literal(true)
    }).refine(
      value =>
        value.ruleState!==undefined ||
        value.ruleDetails!==undefined,
      {message:'At least one budget-rule field must be changed'}
    ),
    annotations: { destructiveHint: true, idempotentHint: true, openWorldHint: true, title: 'Ads sd update budget rule' }
  },input=>guardToolHandler(async () => {
    const ads=runtime();
    return await ads.sponsoredDisplay.updateBudgetRule(
      input.profileId,
      input
    );
  }));


  // ---- SP v3 campaign / ad-group / product-ad writes ----
  // These are the v3 (unversioned /sp/) write endpoints. ads_sp_update_campaign,
  // ads_sp_update_ad_group map to the legacy v2 PUT endpoints; use the v3 tools
  // below to CREATE or ARCHIVE (delete) v3 entities.
  server.registerTool('ads_sp_create_campaign',{
    description:
      'Create one Sponsored Products campaign via the v3 API. Use this to ADD a campaign; use ads_sp_update_campaign (legacy v2) to change name, state, or dailyBudget of an existing one. Requires profileId (find via ads_list_profiles), name, targetingType (MANUAL, AUTO), budget ({budgetType:\'DAILY\', budget} — the official v3 budget object), approved true; state, startDate, endDate, portfolioId optional. Mutating: changes Amazon data. Requires owner approval — confirm with the user before calling.',
    inputSchema:z.object({
      profileId:z.string().min(1),
      name:z.string().min(1),
      targetingType:z.enum(['MANUAL','AUTO']),
      state:z.enum(['ENABLED','PAUSED']).optional(),
      budget:z.object({
        budgetType:z.literal('DAILY'),
        budget:z.number().positive()
      }),
      startDate:z.string().regex(/^\d{8}$/).optional(),
      endDate:z.string().regex(/^\d{8}$/).optional(),
      portfolioId:spId.optional(),
      approved:z.literal(true)
    }),
    annotations: { destructiveHint: true, idempotentHint: false, openWorldHint: true, title: 'Ads sp create campaign' }
  },input=>guardToolHandler(async () => {
    const ads=runtime();
    return await ads.sponsoredProductsWrites.createCampaignV3(
      input.profileId,
      input
    );
  }));

  server.registerTool('ads_sp_delete_campaign',{
    description:
      'Archive (delete) a Sponsored Products campaign via the v3 API. Use this to ARCHIVE a campaign; Amazon treats delete as ARCHIVED. Find the campaignId first with ads_sp_list_campaigns. Requires profileId (your Ads account profile — find via ads_list_profiles), campaignId, approved true. Mutating: changes live Amazon data. Requires owner approval — confirm with the user before calling.',
    inputSchema:z.object({
      profileId:z.string().min(1),
      campaignId:spId,
      approved:z.literal(true)
    }),
    annotations: { destructiveHint: true, idempotentHint: true, openWorldHint: true, title: 'Ads sp delete campaign' }
  },input=>guardToolHandler(async () => {
    const ads=runtime();
    return await ads.sponsoredProductsWrites.deleteCampaignV3(
      input.profileId,
      input
    );
  }));

  server.registerTool('ads_sp_create_ad_group',{
    description:
      'Create one Sponsored Products ad group via the v3 API. Use this to ADD an ad group; use ads_sp_update_ad_group (legacy v2) to change name, state, or defaultBid of an existing one. Requires profileId (find via ads_list_profiles), campaignId, name, approved true; state and defaultBid optional. Mutating: changes live Amazon data. Requires owner approval — confirm with the user before calling.',
    inputSchema:z.object({
      profileId:z.string().min(1),
      campaignId:spId,
      name:z.string().min(1),
      state:z.enum(['ENABLED','PAUSED']).optional(),
      defaultBid:z.number().positive().optional(),
      approved:z.literal(true)
    }),
    annotations: { destructiveHint: true, idempotentHint: false, openWorldHint: true, title: 'Ads sp create ad group' }
  },input=>guardToolHandler(async () => {
    const ads=runtime();
    return await ads.sponsoredProductsWrites.createAdGroupV3(
      input.profileId,
      input
    );
  }));

  server.registerTool('ads_sp_delete_ad_group',{
    description:
      'Archive (delete) a Sponsored Products ad group via the v3 API. Use this to ARCHIVE an ad group; Amazon treats delete as ARCHIVED. Find the adGroupId first with ads_sp_list_ad_groups. Requires profileId (your Ads account profile — find via ads_list_profiles), adGroupId, approved true. Mutating: changes live Amazon data. Requires owner approval — confirm with the user before calling.',
    inputSchema:z.object({
      profileId:z.string().min(1),
      adGroupId:spId,
      approved:z.literal(true)
    }),
    annotations: { destructiveHint: true, idempotentHint: true, openWorldHint: true, title: 'Ads sp delete ad group' }
  },input=>guardToolHandler(async () => {
    const ads=runtime();
    return await ads.sponsoredProductsWrites.deleteAdGroupV3(
      input.profileId,
      input
    );
  }));

  server.registerTool('ads_sp_create_product_ad',{
    description:
      'Create one Sponsored Products product ad via the v3 API. Use this to ADVERTISE an ASIN in an ad group; use ads_sp_update_product_ad to change the ad state afterwards. Requires profileId (find via ads_list_profiles), campaignId, adGroupId, asin, approved true; sku and state optional. Mutating: changes live Amazon data. Requires owner approval — confirm with the user before calling.',
    inputSchema:z.object({
      profileId:z.string().min(1),
      campaignId:spId,
      adGroupId:spId,
      asin:z.string().min(1),
      sku:z.string().min(1).optional(),
      state:z.enum(['ENABLED','PAUSED']).optional(),
      approved:z.literal(true)
    }),
    annotations: { destructiveHint: true, idempotentHint: false, openWorldHint: true, title: 'Ads sp create product ad' }
  },input=>guardToolHandler(async () => {
    const ads=runtime();
    return await ads.sponsoredProductsWrites.createProductAdV3(
      input.profileId,
      input
    );
  }));

  server.registerTool('ads_sp_update_product_ad',{
    description:
      'Update a Sponsored Products product ad\'s state via the v3 API. Find the adId first with ads_sp_list_product_ads. Requires profileId (your Ads account profile — find via ads_list_profiles), adId, approved true, and at least one changed field (state ENABLED, PAUSED, ARCHIVED). Mutating: changes live Amazon data. Requires owner approval — confirm with the user before calling.',
    inputSchema:z.object({
      profileId:z.string().min(1),
      adId:spId,
      campaignId:spId.optional(),
      adGroupId:spId.optional(),
      state:z.enum(['ENABLED','PAUSED','ARCHIVED']).optional(),
      approved:z.literal(true)
    }).refine(
      value =>
        value.campaignId!==undefined ||
        value.adGroupId!==undefined ||
        value.state!==undefined,
      {message:'At least one product-ad field must be changed'}
    ),
    annotations: { destructiveHint: true, idempotentHint: true, openWorldHint: true, title: 'Ads sp update product ad' }
  },input=>guardToolHandler(async () => {
    const ads=runtime();
    return await ads.sponsoredProductsWrites.updateProductAdV3(
      input.profileId,
      input
    );
  }));

  server.registerTool('ads_sp_delete_product_ad',{
    description:
      'Archive (delete) a Sponsored Products product ad via the v3 API. Use this to ARCHIVE a product ad; Amazon treats delete as ARCHIVED. Find the adId first with ads_sp_list_product_ads. Requires profileId (your Ads account profile — find via ads_list_profiles), adId, approved true. Mutating: changes live Amazon data. Requires owner approval — confirm with the user before calling.',
    inputSchema:z.object({
      profileId:z.string().min(1),
      adId:spId,
      approved:z.literal(true)
    }),
    annotations: { destructiveHint: true, idempotentHint: true, openWorldHint: true, title: 'Ads sp delete product ad' }
  },input=>guardToolHandler(async () => {
    const ads=runtime();
    return await ads.sponsoredProductsWrites.deleteProductAdV3(
      input.profileId,
      input
    );
  }));


  // ---- Portfolios v3 (application/vnd.spPortfolio.v3+json) ----
  const portfolioIdList=z.array(spId).max(100);
  const portfolioState=z.enum(['enabled','paused','archived']);
  const portfolioBudgetSchema=z.object({
    budget:z.number().positive(),
    policy:z.enum(['dateRange','monthlyRecurring']),
    startDate:z.string().optional(),
    endDate:z.string().optional()
  }).strict();

  server.registerTool('ads_list_portfolios',{
    description:
      'List Amazon Ads portfolios via the v3 Portfolios API — budget and state groupings for campaigns. Use this to FIND portfolios before assigning them to campaigns. Requires profileId (your Ads account profile — find via ads_list_profiles); optional portfolioIdFilter, nameFilter, stateFilter, nextToken. Read-only.',
    inputSchema:z.object({
      profileId:z.string().min(1),
      portfolioIdFilter:portfolioIdList.optional(),
      nameFilter:z.string().min(1).optional(),
      stateFilter:portfolioState.optional(),
      nextToken:z.string().optional()
    }),
    annotations: { readOnlyHint: true, idempotentHint: true, openWorldHint: true, title: 'Ads list portfolios' }
  },input=>guardToolHandler(async () => {
    const ads=runtime();
    return await new PortfoliosService(ads.client).listPortfolios(
      input.profileId,
      input
    );
  }));

  server.registerTool('ads_create_portfolios',{
    description:
      'Create one or more Amazon Ads portfolios via the v3 Portfolios API. Requires profileId (your Ads account profile — find via ads_list_profiles), portfolios (each with name, state enabled|paused|archived, and budget — amount+policy, with optional startDate/endDate), approved true. Mutating: changes live Amazon data. Requires owner approval — confirm with the user before calling.',
    inputSchema:z.object({
      profileId:z.string().min(1),
      portfolios:z.array(z.object({
        name:z.string().min(1),
        state:portfolioState,
        budget:portfolioBudgetSchema
      }).strict()).min(1).max(100),
      approved:z.literal(true)
    }),
    annotations: { destructiveHint: true, idempotentHint: false, openWorldHint: true, title: 'Ads create portfolios' }
  },input=>guardToolHandler(async () => {
    const ads=runtime();
    return await new PortfoliosService(ads.client).createPortfolios(
      input.profileId,
      input
    );
  }));

  server.registerTool('ads_update_portfolios',{
    description:
      'Update Amazon Ads portfolios\' name, state, or budget via the v3 Portfolios API. Find portfolioIds first with ads_list_portfolios. Requires profileId (your Ads account profile — find via ads_list_profiles), portfolios (each with portfolioId plus at least one changed field), approved true. Mutating: changes live Amazon data. Requires owner approval — confirm with the user before calling.',
    inputSchema:z.object({
      profileId:z.string().min(1),
      portfolios:z.array(z.object({
        portfolioId:spId,
        name:z.string().min(1).optional(),
        state:portfolioState.optional(),
        budget:portfolioBudgetSchema.optional()
      }).strict()).min(1).max(100),
      approved:z.literal(true)
    }),
    annotations: { destructiveHint: true, idempotentHint: true, openWorldHint: true, title: 'Ads update portfolios' }
  },input=>guardToolHandler(async () => {
    const ads=runtime();
    return await new PortfoliosService(ads.client).updatePortfolios(
      input.profileId,
      input
    );
  }));

  server.registerTool('ads_portfolio_budget_usage',{
    description:
      'Read Amazon Ads portfolio budget usage via the v3 Portfolios API — how much budget each portfolio has spent. Use this to CHECK portfolio spend before raising budgets. Requires profileId (your Ads account profile — find via ads_list_profiles); optional portfolioIdFilter and nextToken. Read-only.',
    inputSchema:z.object({
      profileId:z.string().min(1),
      portfolioIdFilter:portfolioIdList.optional(),
      nextToken:z.string().optional()
    }),
    annotations: { readOnlyHint: true, idempotentHint: true, openWorldHint: true, title: 'Ads portfolio budget usage' }
  },input=>guardToolHandler(async () => {
    const ads=runtime();
    return await new PortfoliosService(ads.client).portfolioBudgetUsage(
      input.profileId,
      input
    );
  }));


  // ---- Amazon Marketing Stream ----
  server.registerTool('ads_create_stream_subscription',{
    description:
      'Create an Amazon Marketing Stream subscription that pushes advertising events (hours/seconds datasets) to your SQS or Firehose destination. Requires profileId (your Ads account profile — find via ads_list_profiles), dataSetId, destinationArn (SQS or Firehose ARN), approved true; notes and clientRequestToken optional. Mutating: starts live event delivery. Requires owner approval — confirm with the user before calling.',
    inputSchema:z.object({
      profileId:z.string().min(1),
      dataSetId:z.string().min(1),
      destinationArn:z.string().min(1),
      notes:z.string().max(1024).optional(),
      clientRequestToken:z.string().min(1).optional(),
      approved:z.literal(true)
    }),
    annotations: { destructiveHint: true, idempotentHint: false, openWorldHint: true, title: 'Ads create stream subscription' }
  },input=>guardToolHandler(async () => {
    const ads=runtime();
    return await new MarketingStreamService(ads.client).createSubscription(
      input.profileId,
      input
    );
  }));

  server.registerTool('ads_list_stream_subscriptions',{
    description:
      'List all Amazon Marketing Stream subscriptions for one Ads profile. Use this to FIND a subscriptionId before getting or updating it. Requires profileId (your Ads account profile — find via ads_list_profiles). Read-only.',
    inputSchema:z.object({
      profileId:z.string().min(1)
    }),
    annotations: { readOnlyHint: true, idempotentHint: true, openWorldHint: true, title: 'Ads list stream subscriptions' }
  },input=>guardToolHandler(async () => {
    const ads=runtime();
    return await new MarketingStreamService(ads.client).listSubscriptions(
      input.profileId
    );
  }));

  server.registerTool('ads_get_stream_subscription',{
    description:
      'Fetch exactly one Amazon Marketing Stream subscription by its subscriptionId. Use the list tool to FIND subscriptions; use this only when you already have the ID. Requires profileId (your Ads account profile — find via ads_list_profiles) and subscriptionId. Read-only.',
    inputSchema:z.object({
      profileId:z.string().min(1),
      subscriptionId:z.union([z.string(),z.number()])
    }),
    annotations: { readOnlyHint: true, idempotentHint: true, openWorldHint: true, title: 'Ads get stream subscription' }
  },input=>guardToolHandler(async () => {
    const ads=runtime();
    return await new MarketingStreamService(ads.client).getSubscription(
      input.profileId,
      input.subscriptionId
    );
  }));

  server.registerTool('ads_update_stream_subscription',{
    description:
      'Update an Amazon Marketing Stream subscription\'s notes or status. To REMOVE a subscription, set status to ARCHIVED — there is no delete endpoint. Requires profileId (find via ads_list_profiles), subscriptionId, approved true, and at least one of notes or status (ACTIVE, ARCHIVED). Mutating: changes live Amazon data. Requires owner approval — confirm with the user before calling.',
    inputSchema:z.object({
      profileId:z.string().min(1),
      subscriptionId:z.union([z.string(),z.number()]),
      notes:z.string().max(1024).optional(),
      status:z.enum(['ACTIVE','ARCHIVED']).optional(),
      approved:z.literal(true)
    }).refine(
      value =>
        value.notes!==undefined ||
        value.status!==undefined,
      {message:'At least one subscription field must be changed'}
    ),
    annotations: { destructiveHint: true, idempotentHint: true, openWorldHint: true, title: 'Ads update stream subscription' }
  },input=>guardToolHandler(async () => {
    const ads=runtime();
    return await new MarketingStreamService(ads.client).updateSubscription(
      input.profileId,
      input
    );
  }));


  // ---- Amazon Marketing Cloud (AMC) ----
  // AMC is Amazon's clean-room SQL analytics surface. It requires a provisioned
  // AMC instance (instanceId) and advertiser access; it is NOT available on
  // every Ads profile automatically. India is in Amazon's published AMC
  // availability list. Queries run via schedules; results land in the
  // instance's S3 bucket. There is deliberately no on-demand execution tool:
  // the official guides reference workflow executions but publish no exact
  // method + path that could be verified, so no endpoint is wired.
  const amcContextSchema={
    advertiserId:z.string().min(1).optional(),
    marketplaceId:z.string().min(1).optional()
  };

  server.registerTool('ads_amc_create_workflow',{
    description:
      'Create an Amazon Marketing Cloud SQL workflow (a reusable named SQL query) on an AMC instance. Requires profileId (find via ads_list_profiles), instanceId (your provisioned AMC instance), workflowId (letters, digits, ".", "-", "_" only), sqlQuery (single-line SQL), approved true; optional aggregation-threshold columns distinctUserCountColumn, filteredMetricsDiscriminatorColumn, filteredReasonColumn, plus optional advertiserId/marketplaceId. Mutating: creates an AMC asset. Requires owner approval — confirm with the user before calling.',
    inputSchema:z.object({
      profileId:z.string().min(1),
      instanceId:z.string().min(1),
      workflowId:z.string().min(1),
      sqlQuery:z.string().min(1),
      distinctUserCountColumn:z.string().min(1).optional(),
      filteredMetricsDiscriminatorColumn:z.string().min(1).optional(),
      filteredReasonColumn:z.string().min(1).optional(),
      approved:z.literal(true),
      ...amcContextSchema
    }),
    annotations: { destructiveHint: true, idempotentHint: false, openWorldHint: true, title: 'Ads AMC create workflow' }
  },input=>guardToolHandler(async () => {
    const ads=runtime();
    return await new AmcService(ads.client).createWorkflow(
      input.profileId,
      input
    );
  }));

  server.registerTool('ads_amc_list_workflows',{
    description:
      'List AMC SQL workflows on an AMC instance. Use this to FIND a workflowId before getting, updating or scheduling it. Requires profileId (find via ads_list_profiles) and instanceId; optional advertiserId/marketplaceId. Read-only.',
    inputSchema:z.object({
      profileId:z.string().min(1),
      instanceId:z.string().min(1),
      ...amcContextSchema
    }),
    annotations: { readOnlyHint: true, idempotentHint: true, openWorldHint: true, title: 'Ads AMC list workflows' }
  },input=>guardToolHandler(async () => {
    const ads=runtime();
    return await new AmcService(ads.client).listWorkflows(
      input.profileId,
      input.instanceId,
      input
    );
  }));

  server.registerTool('ads_amc_get_workflow',{
    description:
      'Fetch exactly one AMC SQL workflow by its workflowId, including its SQL. Use the list tool to FIND workflows; use this only when you already have the ID. Requires profileId (find via ads_list_profiles), instanceId and workflowId; optional advertiserId/marketplaceId. Read-only.',
    inputSchema:z.object({
      profileId:z.string().min(1),
      instanceId:z.string().min(1),
      workflowId:z.string().min(1),
      ...amcContextSchema
    }),
    annotations: { readOnlyHint: true, idempotentHint: true, openWorldHint: true, title: 'Ads AMC get workflow' }
  },input=>guardToolHandler(async () => {
    const ads=runtime();
    return await new AmcService(ads.client).getWorkflow(
      input.profileId,
      input.instanceId,
      input.workflowId,
      input
    );
  }));

  server.registerTool('ads_amc_update_workflow',{
    description:
      'Update an AMC SQL workflow\'s query (and optional aggregation-threshold columns). Requires profileId (find via ads_list_profiles), instanceId, workflowId, sqlQuery, approved true; optional advertiserId/marketplaceId. Mutating: changes AMC analytics assets. Requires owner approval — confirm with the user before calling.',
    inputSchema:z.object({
      profileId:z.string().min(1),
      instanceId:z.string().min(1),
      workflowId:z.string().min(1),
      sqlQuery:z.string().min(1),
      distinctUserCountColumn:z.string().min(1).optional(),
      filteredMetricsDiscriminatorColumn:z.string().min(1).optional(),
      filteredReasonColumn:z.string().min(1).optional(),
      approved:z.literal(true),
      ...amcContextSchema
    }),
    annotations: { destructiveHint: true, idempotentHint: true, openWorldHint: true, title: 'Ads AMC update workflow' }
  },input=>guardToolHandler(async () => {
    const ads=runtime();
    return await new AmcService(ads.client).updateWorkflow(
      input.profileId,
      input
    );
  }));

  server.registerTool('ads_amc_delete_workflow',{
    description:
      'Delete an AMC SQL workflow. There is no archive state — deletion is permanent. Requires profileId (find via ads_list_profiles), instanceId, workflowId, approved true; optional advertiserId/marketplaceId. Destructive and irreversible: requires owner approval — confirm with the user before calling.',
    inputSchema:z.object({
      profileId:z.string().min(1),
      instanceId:z.string().min(1),
      workflowId:z.string().min(1),
      approved:z.literal(true),
      ...amcContextSchema
    }),
    annotations: { destructiveHint: true, idempotentHint: true, openWorldHint: true, title: 'Ads AMC delete workflow' }
  },input=>guardToolHandler(async () => {
    const ads=runtime();
    return await new AmcService(ads.client).deleteWorkflow(
      input.profileId,
      input
    );
  }));

  server.registerTool('ads_amc_create_schedule',{
    description:
      'Create an AMC schedule that runs a workflow\'s SQL on a cadence and writes results to the instance S3 bucket. Requires profileId (find via ads_list_profiles), instanceId, scheduleId, workflowId, approved true; optional aggregationPeriod (e.g. Weekly), aggregationStartDay (e.g. Tuesday), aggregationHourUtc (0-23, hours after midnight UTC), scheduleEnabled, advertiserId, marketplaceId. Mutating: starts recurring query runs. Requires owner approval — confirm with the user before calling.',
    inputSchema:z.object({
      profileId:z.string().min(1),
      instanceId:z.string().min(1),
      scheduleId:z.string().min(1),
      workflowId:z.string().min(1),
      aggregationPeriod:z.string().min(1).optional(),
      aggregationStartDay:z.string().min(1).optional(),
      aggregationHourUtc:z.number().int().min(0).max(23).optional(),
      scheduleEnabled:z.boolean().optional(),
      approved:z.literal(true),
      ...amcContextSchema
    }),
    annotations: { destructiveHint: true, idempotentHint: false, openWorldHint: true, title: 'Ads AMC create schedule' }
  },input=>guardToolHandler(async () => {
    const ads=runtime();
    return await new AmcService(ads.client).createSchedule(
      input.profileId,
      input
    );
  }));

  server.registerTool('ads_amc_list_schedules',{
    description:
      'List AMC schedules on an AMC instance. Use this to FIND a scheduleId before getting or updating it. Requires profileId (find via ads_list_profiles) and instanceId; optional advertiserId/marketplaceId. Read-only.',
    inputSchema:z.object({
      profileId:z.string().min(1),
      instanceId:z.string().min(1),
      ...amcContextSchema
    }),
    annotations: { readOnlyHint: true, idempotentHint: true, openWorldHint: true, title: 'Ads AMC list schedules' }
  },input=>guardToolHandler(async () => {
    const ads=runtime();
    return await new AmcService(ads.client).listSchedules(
      input.profileId,
      input.instanceId,
      input
    );
  }));

  server.registerTool('ads_amc_get_schedule',{
    description:
      'Fetch exactly one AMC schedule by its scheduleId. Use the list tool to FIND schedules; use this only when you already have the ID. Requires profileId (find via ads_list_profiles), instanceId and scheduleId; optional advertiserId/marketplaceId. Read-only.',
    inputSchema:z.object({
      profileId:z.string().min(1),
      instanceId:z.string().min(1),
      scheduleId:z.string().min(1),
      ...amcContextSchema
    }),
    annotations: { readOnlyHint: true, idempotentHint: true, openWorldHint: true, title: 'Ads AMC get schedule' }
  },input=>guardToolHandler(async () => {
    const ads=runtime();
    return await new AmcService(ads.client).getSchedule(
      input.profileId,
      input.instanceId,
      input.scheduleId,
      input
    );
  }));

  server.registerTool('ads_amc_update_schedule',{
    description:
      'Update an AMC schedule (cadence, enabled flag, linked workflow). Requires profileId (find via ads_list_profiles), instanceId, scheduleId, approved true; optional aggregationPeriod, aggregationStartDay, aggregationHourUtc, scheduleEnabled, advertiserId, marketplaceId. Mutating: changes when queries run. Requires owner approval — confirm with the user before calling.',
    inputSchema:z.object({
      profileId:z.string().min(1),
      instanceId:z.string().min(1),
      scheduleId:z.string().min(1),
      aggregationPeriod:z.string().min(1).optional(),
      aggregationStartDay:z.string().min(1).optional(),
      aggregationHourUtc:z.number().int().min(0).max(23).optional(),
      scheduleEnabled:z.boolean().optional(),
      approved:z.literal(true),
      ...amcContextSchema
    }),
    annotations: { destructiveHint: true, idempotentHint: true, openWorldHint: true, title: 'Ads AMC update schedule' }
  },input=>guardToolHandler(async () => {
    const ads=runtime();
    return await new AmcService(ads.client).updateSchedule(
      input.profileId,
      input
    );
  }));

  server.registerTool('ads_amc_get_audience_terms',{
    description:
      'Read the AMC audience-connection terms status for an advertiser (whether AMC Terms were accepted — required before uploading audience records). Requires profileId (find via ads_list_profiles); optional advertiserId/marketplaceId. Read-only. Terms acceptance itself is intentionally not exposed: it is a legal action that needs explicit owner sign-off outside this tool.',
    inputSchema:z.object({
      profileId:z.string().min(1),
      ...amcContextSchema
    }),
    annotations: { readOnlyHint: true, idempotentHint: true, openWorldHint: true, title: 'Ads AMC get audience terms' }
  },input=>guardToolHandler(async () => {
    const ads=runtime();
    return await new AmcService(ads.client).getTerms(
      input.profileId,
      input
    );
  }));

  server.registerTool('ads_amc_get_audience_metadata',{
    description:
      'Fetch one AMC data-provider audience\'s metadata by its audienceId. Requires profileId (find via ads_list_profiles) and audienceId; optional advertiserId/marketplaceId. Read-only.',
    inputSchema:z.object({
      profileId:z.string().min(1),
      audienceId:z.string().min(1),
      ...amcContextSchema
    }),
    annotations: { readOnlyHint: true, idempotentHint: true, openWorldHint: true, title: 'Ads AMC get audience metadata' }
  },input=>guardToolHandler(async () => {
    const ads=runtime();
    return await new AmcService(ads.client).getAudienceMetadata(
      input.profileId,
      input.audienceId,
      input
    );
  }));

  server.registerTool('ads_amc_upload_audience_records',{
    description:
      'Upload audience records to AMC and/or Amazon DSP (official Audiences API: POST /amc/audiences/records). Requires profileId (find via ads_list_profiles), audienceId, and records — records must contain HASHED PII only per Amazon\'s hashing rules; never pass raw emails, phone numbers, or raw identifiers. Optional targetResource (pre-configured entity mapping) and countryCode (ISO 3166, e.g. IN — recommended). Async: returns a jobRequestId whose status is read back automatically and can be re-polled with ads_amc_get_audience_upload_status. Mutating write: requires owner approval — confirm with the user before calling.',
    inputSchema:z.object({
      profileId:z.string().min(1),
      audienceId:z.string().min(1),
      records:z.array(z.record(z.string(),z.string())).min(1),
      targetResource:z.record(z.string(),z.unknown()).optional(),
      countryCode:z.string().length(2).optional(),
      approved:z.literal(true),
      ...amcContextSchema
    }),
    annotations: { destructiveHint: true, idempotentHint: false, openWorldHint: true, title: 'Ads AMC upload audience records' }
  },input=>guardToolHandler(async () => {
    const ads=runtime();
    return await new AmcService(ads.client).uploadAudienceRecords(
      input.profileId,
      input
    );
  }));

  server.registerTool('ads_amc_get_audience_upload_status',{
    description:
      'Check an AMC audience records upload\'s status by its jobRequestId (official Audiences API: GET /amc/audiences/records/{jobRequestId}). Use after ads_amc_upload_audience_records. Requires profileId (find via ads_list_profiles) and jobRequestId. Read-only.',
    inputSchema:z.object({
      profileId:z.string().min(1),
      jobRequestId:z.string().min(1),
      ...amcContextSchema
    }),
    annotations: { readOnlyHint: true, idempotentHint: true, openWorldHint: true, title: 'Ads AMC get audience upload status' }
  },input=>guardToolHandler(async () => {
    const ads=runtime();
    return await new AmcService(ads.client).getAudienceUploadStatus(
      input.profileId,
      input.jobRequestId,
      input
    );
  }));

  server.registerTool('ads_amc_create_lookalike_audience',{
    description:
      'Create a rule-based lookalike audience in AMC (official API: POST /amc/audiences/lookalike) — starts the execution workflow that builds the lookalike and activates it in the target product. Requires profileId (find via ads_list_profiles) and a seed audience: either seedAudienceId (an existing AMC audience) or seedSqlQuery (the SQL copied from an existing audience). The seed must resolve to 500–500,000 user_ids or creation fails. No verified read-back endpoint exists, so confirm the created audience in the AMC UI or via ads_amc_get_audience_metadata. Mutating write: requires owner approval — confirm with the user before calling.',
    inputSchema:z.object({
      profileId:z.string().min(1),
      seedAudienceId:z.string().min(1).optional(),
      seedSqlQuery:z.string().min(1).optional(),
      parameters:z.record(z.string(),z.unknown()).optional(),
      approved:z.literal(true),
      ...amcContextSchema
    }),
    annotations: { destructiveHint: true, idempotentHint: false, openWorldHint: true, title: 'Ads AMC create lookalike audience' }
  },input=>guardToolHandler(async () => {
    const ads=runtime();
    return await new AmcService(ads.client).createLookalikeAudience(
      input.profileId,
      input
    );
  }));


  // ---- Recommendations ----
  // Contract note: only GET /sp/campaign/recommendations exists in the official
  // Ads API contracts. The POST filter variant (ads_sp_fetch_campaign_recommendations)
  // and the /recommendations/{list,apply,update} tools were removed because no
  // official contract defines them.
  server.registerTool('ads_sp_campaign_recommendations',{
    description:
      'Get Sponsored Products campaign recommendations — Amazon\'s suggested improvements for your campaigns (bid, budget, targeting). This is the only recommendations endpoint in the official Ads API contract. Requires profileId (your Ads account profile — find via ads_list_profiles). Read-only.',
    inputSchema:z.object({
      profileId:z.string().min(1)
    }),
    annotations: { readOnlyHint: true, idempotentHint: true, openWorldHint: true, title: 'Ads sp campaign recommendations' }
  },input=>guardToolHandler(async () => {
    const ads=runtime();
    return await new RecommendationsService(ads.client).spCampaignRecommendations(
      input.profileId
    );
  }));


  // ---- Brand Stores ----
  server.registerTool('ads_list_stores',{
    description:
      'List the advertiser\'s Amazon brand Stores via the v1 Stores API — store names, store IDs, and their brandEntityIds (entityId). Use this to FIND a brandEntityId before calling ads_store_insights. Requires profileId (your Ads account profile — find via ads_list_profiles); maxResults and nextToken optional for paging. Read-only.',
    inputSchema:z.object({
      profileId:z.string().min(1),
      maxResults:z.number().int().min(1).max(100).optional(),
      nextToken:z.string().optional()
    }),
    annotations: { readOnlyHint: true, idempotentHint: true, openWorldHint: true, title: 'Ads list stores' }
  },input=>guardToolHandler(async () => {
    const ads=runtime();
    return await new BrandStoresService(ads.client).listStores(
      input.profileId,
      {maxResults:input.maxResults,nextToken:input.nextToken}
    );
  }));

  server.registerTool('ads_store_insights',{
    description:
      'Read insight metrics for one Amazon brand Store — traffic and performance broken down by dimension over a date range. Find the brandEntityId first with ads_list_stores. Requires profileId (your Ads account profile — find via ads_list_profiles), brandEntityId, startDate, endDate (YYYYMMDD); dimension and metrics optional. Read-only.',
    inputSchema:z.object({
      profileId:z.string().min(1),
      brandEntityId:z.string().min(1),
      startDate:z.string().regex(/^\d{8}$/),
      endDate:z.string().regex(/^\d{8}$/),
      dimension:z.string().min(1).optional(),
      metrics:z.array(z.string().min(1)).max(20).optional()
    }),
    annotations: { readOnlyHint: true, idempotentHint: true, openWorldHint: true, title: 'Ads store insights' }
  },input=>guardToolHandler(async () => {
    const ads=runtime();
    return await new BrandStoresService(ads.client).storeInsights(
      input.profileId,
      input
    );
  }));


  // ---- Billing / invoices ----
  server.registerTool('ads_list_invoice_summaries',{
    description:
      'List Amazon Ads invoice summary documents for one Ads profile — billing invoices with totals and statuses. Requires profileId (your Ads account profile — find via ads_list_profiles). Read-only.',
    inputSchema:z.object({
      profileId:z.string().min(1)
    }),
    annotations: { readOnlyHint: true, idempotentHint: true, openWorldHint: true, title: 'Ads list invoice summaries' }
  },input=>guardToolHandler(async () => {
    const ads=runtime();
    return await new BillingService(ads.client).listInvoiceSummaries(
      input.profileId
    );
  }));

  server.registerTool('ads_billing_statuses',{
    description:
      'Read billing account statuses for one Ads profile — payment health and billing state. Requires profileId (your Ads account profile — find via ads_list_profiles). Read-only.',
    inputSchema:z.object({
      profileId:z.string().min(1)
    }),
    annotations: { readOnlyHint: true, idempotentHint: true, openWorldHint: true, title: 'Ads billing statuses' }
  },input=>guardToolHandler(async () => {
    const ads=runtime();
    return await new BillingService(ads.client).billingStatuses(
      input.profileId
    );
  }));

  server.registerTool('ads_billing_notifications',{
    description:
      'Read billing notifications for one Ads profile — invoice and payment alerts from Amazon. Requires profileId (your Ads account profile — find via ads_list_profiles). Read-only.',
    inputSchema:z.object({
      profileId:z.string().min(1)
    }),
    annotations: { readOnlyHint: true, idempotentHint: true, openWorldHint: true, title: 'Ads billing notifications' }
  },input=>guardToolHandler(async () => {
    const ads=runtime();
    return await new BillingService(ads.client).billingNotifications(
      input.profileId
    );
  }));


  // ---- SP campaign optimization rules (application/vnd.optimizationrules.v1+json) ----
  const optimizationRuleSchema=z.object({
    campaignOptimizationId:spId.optional(),
    ruleName:z.string().min(1).optional(),
    ruleType:z.string().min(1).optional(),
    ruleState:z.string().min(1).optional()
  }).passthrough();

  server.registerTool('ads_sp_create_optimization_rule',{
    description:
      'Create a Sponsored Products campaign optimization rule — automated bid/budget actions. Requires profileId (your Ads account profile — find via ads_list_profiles), a rule object (ruleName, ruleType, ruleState, conditions and actions), approved true. Mutating: changes live Amazon data. Requires owner approval — confirm with the user before calling.',
    inputSchema:z.object({
      profileId:z.string().min(1),
      rule:optimizationRuleSchema,
      approved:z.literal(true)
    }),
    annotations: { destructiveHint: true, idempotentHint: false, openWorldHint: true, title: 'Ads sp create optimization rule' }
  },input=>guardToolHandler(async () => {
    const ads=runtime();
    return await new SponsoredProductsOptimizationRulesService(ads.client).createOptimizationRule(
      input.profileId,
      input
    );
  }));

  server.registerTool('ads_sp_update_optimization_rule',{
    description:
      'Update a Sponsored Products campaign optimization rule. Find the campaignOptimizationId first with ads_sp_optimization_rule_state. Requires profileId (your Ads account profile — find via ads_list_profiles), a rule object including campaignOptimizationId, approved true. Mutating: changes live Amazon data. Requires owner approval — confirm with the user before calling.',
    inputSchema:z.object({
      profileId:z.string().min(1),
      rule:optimizationRuleSchema,
      approved:z.literal(true)
    }),
    annotations: { destructiveHint: true, idempotentHint: true, openWorldHint: true, title: 'Ads sp update optimization rule' }
  },input=>guardToolHandler(async () => {
    const ads=runtime();
    return await new SponsoredProductsOptimizationRulesService(ads.client).updateOptimizationRule(
      input.profileId,
      input
    );
  }));

  server.registerTool('ads_sp_get_optimization_rule',{
    description:
      'Fetch exactly one Sponsored Products campaign optimization rule by its campaignOptimizationId. Requires profileId (your Ads account profile — find via ads_list_profiles) and campaignOptimizationId. Read-only.',
    inputSchema:z.object({
      profileId:z.string().min(1),
      campaignOptimizationId:spId
    }),
    annotations: { readOnlyHint: true, idempotentHint: true, openWorldHint: true, title: 'Ads sp get optimization rule' }
  },input=>guardToolHandler(async () => {
    const ads=runtime();
    return await new SponsoredProductsOptimizationRulesService(ads.client).getOptimizationRule(
      input.profileId,
      input.campaignOptimizationId
    );
  }));

  server.registerTool('ads_sp_delete_optimization_rule',{
    description:
      'Delete a Sponsored Products campaign optimization rule. Requires profileId (your Ads account profile — find via ads_list_profiles), campaignOptimizationId, approved true. Mutating: changes live Amazon data. Requires owner approval — confirm with the user before calling.',
    inputSchema:z.object({
      profileId:z.string().min(1),
      campaignOptimizationId:spId,
      approved:z.literal(true)
    }),
    annotations: { destructiveHint: true, idempotentHint: true, openWorldHint: true, title: 'Ads sp delete optimization rule' }
  },input=>guardToolHandler(async () => {
    const ads=runtime();
    return await new SponsoredProductsOptimizationRulesService(ads.client).deleteOptimizationRule(
      input.profileId,
      input
    );
  }));

  server.registerTool('ads_sp_optimization_rule_eligibility',{
    description:
      'Check which Sponsored Products campaign optimization rule types are eligible for an account. Requires profileId (your Ads account profile — find via ads_list_profiles). Read-only.',
    inputSchema:z.object({
      profileId:z.string().min(1)
    }),
    annotations: { readOnlyHint: true, idempotentHint: true, openWorldHint: true, title: 'Ads sp optimization rule eligibility' }
  },input=>guardToolHandler(async () => {
    const ads=runtime();
    return await new SponsoredProductsOptimizationRulesService(ads.client).optimizationRuleEligibility(
      input.profileId
    );
  }));

  server.registerTool('ads_sp_optimization_rule_state',{
    description:
      'Read states of Sponsored Products campaign optimization rules — which rules exist and whether they are active. Requires profileId (your Ads account profile — find via ads_list_profiles). Read-only.',
    inputSchema:z.object({
      profileId:z.string().min(1)
    }),
    annotations: { readOnlyHint: true, idempotentHint: true, openWorldHint: true, title: 'Ads sp optimization rule state' }
  },input=>guardToolHandler(async () => {
    const ads=runtime();
    return await new SponsoredProductsOptimizationRulesService(ads.client).optimizationRuleState(
      input.profileId
    );
  }));

  // DISABLED (2026-09-28): tool 'ads_sp_associate_optimization_rules' calls
  // POST /sp/campaigns/{campaignId}/optimizationRules, which does NOT exist in the
  // official Amazon Ads API (verified against advertising.amazon.com/API/docs).
  // It was likely confused with POST /sp/campaigns/{campaignId}/budgetRules.
  // Code is kept (not deleted) so it can be re-enabled if Amazon adds the endpoint.
  // Original registration preserved below inside a block comment.
  // NOTE: the method name is intentionally written as `registerTool_DISABLED`
  // (instead of `registerTool`) so the tool-catalog generator regex does not
  // count this disabled tool. To re-enable, restore the original call.
  /*
  server.registerTool_DISABLED('ads_sp_associate_optimization_rules',{
    description:
      'Associate campaign optimization rules with a Sponsored Products campaign. Find rule IDs with ads_sp_optimization_rule_state first. Requires profileId (your Ads account profile — find via ads_list_profiles), campaignId, campaignOptimizationIds, approved true. Mutating: changes live Amazon data. Requires owner approval — confirm with the user before calling.',
    inputSchema:z.object({
      profileId:z.string().min(1),
      campaignId:spId,
      campaignOptimizationIds:z.array(spId).min(1).max(100),
      approved:z.literal(true)
    }),
    annotations: { destructiveHint: true, idempotentHint: true, openWorldHint: true, title: 'Ads sp associate optimization rules' }
  },input=>guardToolHandler(async () => {
    const ads=runtime();
    return await new SponsoredProductsOptimizationRulesService(ads.client).associateOptimizationRules(
      input.profileId,
      input
    );
  }));
  */


  // ---- SD creatives ----
  const sdCreativeSchema=z.object({
    assetId:z.string().min(1),
    assetVersion:z.string().min(1),
    adGroupId:spId.optional(),
    creativeType:z.string().min(1).optional(),
    state:z.enum(['enabled','paused']).optional()
  }).passthrough();

  server.registerTool('ads_sd_list_creatives',{
    description:
      'List Sponsored Display creatives — ad creatives built from Creative Asset Library assets. Use this to FIND creatives before updating them. Requires profileId (your Ads account profile — find via ads_list_profiles). Read-only.',
    inputSchema:z.object({
      profileId:z.string().min(1)
    }),
    annotations: { readOnlyHint: true, idempotentHint: true, openWorldHint: true, title: 'Ads sd list creatives' }
  },input=>guardToolHandler(async () => {
    const ads=runtime();
    return await ads.sponsoredDisplay.listCreatives(
      input.profileId
    );
  }));

  server.registerTool('ads_sd_create_creatives',{
    description:
      'Create Sponsored Display creatives from Creative Asset Library assets — each creative references an assetId and assetVersion. Requires profileId (your Ads account profile — find via ads_list_profiles), creatives (each with assetId, assetVersion; optional adGroupId, creativeType, state), approved true. Mutating: changes live Amazon data. Requires owner approval — confirm with the user before calling.',
    inputSchema:z.object({
      profileId:z.string().min(1),
      creatives:z.array(sdCreativeSchema).min(1).max(100),
      approved:z.literal(true)
    }),
    annotations: { destructiveHint: true, idempotentHint: false, openWorldHint: true, title: 'Ads sd create creatives' }
  },input=>guardToolHandler(async () => {
    const ads=runtime();
    return await ads.sponsoredDisplay.createCreatives(
      input.profileId,
      input
    );
  }));

  server.registerTool('ads_sd_update_creatives',{
    description:
      'Update Sponsored Display creatives\' state or asset references. Find creativeIds first with ads_sd_list_creatives. Requires profileId (your Ads account profile — find via ads_list_profiles), creatives (each with creativeId plus changed fields), approved true. Mutating: changes live Amazon data. Requires owner approval — confirm with the user before calling.',
    inputSchema:z.object({
      profileId:z.string().min(1),
      creatives:z.array(z.object({
        creativeId:spId
      }).passthrough()).min(1).max(100),
      approved:z.literal(true)
    }),
    annotations: { destructiveHint: true, idempotentHint: true, openWorldHint: true, title: 'Ads sd update creatives' }
  },input=>guardToolHandler(async () => {
    const ads=runtime();
    return await ads.sponsoredDisplay.updateCreatives(
      input.profileId,
      input
    );
  }));


  // ---- SB budget rules ----
  server.registerTool('ads_sb_create_budget_rule',{
    description:
      'Create Sponsored Brands budget rules — automated budget adjustments for SB campaigns. Requires profileId (your Ads account profile — find via ads_list_profiles), budgetRulesDetails (name, ruleType SCHEDULE|PERFORMANCE, duration, recurrence, budgetIncreaseBy), approved true. Mutating: changes live Amazon data. Requires owner approval — confirm with the user before calling.',
    inputSchema:z.object({
      profileId:z.string().min(1),
      budgetRulesDetails:z.array(budgetRuleDetailsSchema).min(1).max(100),
      approved:z.literal(true)
    }),
    annotations: { destructiveHint: true, idempotentHint: false, openWorldHint: true, title: 'Ads sb create budget rule' }
  },input=>guardToolHandler(async () => {
    const ads=runtime();
    return await new SponsoredBrandsBudgetRulesService(ads.client).createBudgetRules(
      input.profileId,
      input
    );
  }));

  server.registerTool('ads_sb_list_budget_rules',{
    description:
      'List Sponsored Brands budget rules for one Ads profile. Use this to FIND rules before reading or deleting them. Requires profileId (your Ads account profile — find via ads_list_profiles); pageSize optional. Read-only.',
    inputSchema:z.object({
      profileId:z.string().min(1),
      pageSize:z.number().int().min(1).max(100).optional()
    }),
    annotations: { readOnlyHint: true, idempotentHint: true, openWorldHint: true, title: 'Ads sb list budget rules' }
  },input=>guardToolHandler(async () => {
    const ads=runtime();
    return await new SponsoredBrandsBudgetRulesService(ads.client).listBudgetRules(
      input.profileId,
      input
    );
  }));

  server.registerTool('ads_sb_get_budget_rule',{
    description:
      'Fetch exactly one Sponsored Brands budget rule by its budgetRuleId. Use the list tool to FIND rules; use this only when you already have the ID. Requires profileId (your Ads account profile — find via ads_list_profiles) and budgetRuleId. Read-only.',
    inputSchema:z.object({
      profileId:z.string().min(1),
      budgetRuleId:spId
    }),
    annotations: { readOnlyHint: true, idempotentHint: true, openWorldHint: true, title: 'Ads sb get budget rule' }
  },input=>guardToolHandler(async () => {
    const ads=runtime();
    return await new SponsoredBrandsBudgetRulesService(ads.client).getBudgetRule(
      input.profileId,
      input.budgetRuleId
    );
  }));

}
