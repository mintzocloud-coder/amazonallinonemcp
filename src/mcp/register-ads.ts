import type { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { z } from 'zod';
import type { AdsRuntime } from '../ads/runtime.js';
import { toolResult } from './result.js';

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
    inputSchema: z.object({})
  }, async () => {
    const ads = runtime();
    return toolResult({
      region: ads.session.region,
      selectedProfileId: ads.session.selectedProfileId,
      profiles: ads.session.profiles
    });
  });

  server.registerTool('ads_refresh_profiles', {
    description:
      'Re-fetch the Amazon Ads profile list live from the linked regional Ads endpoint. Use this when ads_list_profiles looks outdated — it pulls fresh profiles instead of the cached session list. No parameters needed. Read-only.',
    inputSchema: z.object({})
  }, async () => {
    const ads = runtime();
    const profiles = await ads.client.listProfiles();
    return toolResult({
      region: ads.session.region,
      profiles
    });
  });

  server.registerTool('ads_profile_status', {
    description:
      'Show whether Amazon Ads is linked and which profile is currently selected, including that profile\'s details. Use this to confirm the active profile before other Ads calls; use ads_list_profiles to find a different one. Takes an optional profileId, defaulting to the selected profile. Read-only.',
    inputSchema: z.object({
      profileId: z.string().optional()
    })
  }, async input => {
    const ads = runtime();
    const selected = input.profileId ?? ads.session.selectedProfileId;
    return toolResult({
      linked: true,
      region: ads.session.region,
      selectedProfileId: selected,
      profile:
        ads.session.profiles.find(p => p.profileId === selected) ?? null
    });
  });

  server.registerTool('ads_sp_list_campaigns', {
    description: 'List Sponsored Products campaigns — keyword- and product-targeted ads on Amazon product and search pages — for one Ads profile. Use this to FIND campaigns by filters; use ads_sp_get_campaign only when you already have the campaignId. Requires profileId (your Ads account profile — find via ads_list_profiles); filters: stateFilter, campaignIdFilter; page with pageSize and startIndex. Read-only.',
    inputSchema: z.object({
      profileId: z.string().min(1),
      stateFilter: z.enum(['ENABLED','PAUSED','ARCHIVED']).optional(),
      campaignIdFilter: z.array(z.union([z.string(),z.number()])).optional(),
      pageSize: z.number().int().min(1).max(1000).optional(),
      startIndex: z.number().int().min(0).optional()
    })
  }, async input => {
    const ads = runtime();
    return toolResult(await ads.sponsoredProducts.listCampaigns(input.profileId,input));
  });

  server.registerTool('ads_sp_get_campaign', {
    description: 'Fetch exactly one Sponsored Products campaign by its campaignId. Use the list tool to FIND by filters; use the get_* tool only when you already have the ID. Requires profileId (your Ads account profile — find via ads_list_profiles) and campaignId. Read-only.',
    inputSchema: z.object({
      profileId: z.string().min(1),
      campaignId: z.union([z.string(),z.number()])
    })
  }, async input => {
    const ads = runtime();
    return toolResult(await ads.sponsoredProducts.getCampaign(input.profileId,input.campaignId));
  });

  server.registerTool('ads_sp_list_ad_groups', {
    description: 'List Sponsored Products ad groups for one Ads profile. Use this to FIND ad groups by filters; use ads_sp_get_ad_group only when you already have the adGroupId. Requires profileId (your Ads account profile — find via ads_list_profiles); filters: stateFilter, campaignIdFilter, adGroupIdFilter; page with pageSize and startIndex. Read-only.',
    inputSchema: z.object({
      profileId: z.string().min(1),
      stateFilter: z.enum(['ENABLED','PAUSED','ARCHIVED']).optional(),
      campaignIdFilter: z.array(z.union([z.string(),z.number()])).optional(),
      adGroupIdFilter: z.array(z.union([z.string(),z.number()])).optional(),
      pageSize: z.number().int().min(1).max(1000).optional(),
      startIndex: z.number().int().min(0).optional()
    })
  }, async input => {
    const ads = runtime();
    return toolResult(await ads.sponsoredProducts.listAdGroups(input.profileId,input));
  });

  server.registerTool('ads_sp_get_ad_group', {
    description: 'Fetch exactly one Sponsored Products ad group by its adGroupId. Use the list tool to FIND by filters; use the get_* tool only when you already have the ID. Requires profileId (your Ads account profile — find via ads_list_profiles) and adGroupId. Read-only.',
    inputSchema: z.object({
      profileId: z.string().min(1),
      adGroupId: z.union([z.string(),z.number()])
    })
  }, async input => {
    const ads = runtime();
    return toolResult(await ads.sponsoredProducts.getAdGroup(input.profileId,input.adGroupId));
  });

  server.registerTool('ads_sp_list_keywords', {
    description: 'List Sponsored Products keyword targets for one Ads profile. Use this to FIND keywords by filters; use ads_sp_get_keyword only when you already have the keywordId. Requires profileId (your Ads account profile — find via ads_list_profiles); filters: stateFilter, campaignIdFilter, adGroupIdFilter, keywordIdFilter, matchTypeFilter (EXACT, PHRASE, BROAD); page with pageSize and startIndex. Read-only.',
    inputSchema: z.object({
      profileId: z.string().min(1),
      stateFilter: z.enum(['ENABLED','PAUSED','ARCHIVED']).optional(),
      campaignIdFilter: z.array(z.union([z.string(),z.number()])).optional(),
      adGroupIdFilter: z.array(z.union([z.string(),z.number()])).optional(),
      keywordIdFilter: z.array(z.union([z.string(),z.number()])).optional(),
      matchTypeFilter: z.enum(['EXACT','PHRASE','BROAD']).optional(),
      pageSize: z.number().int().min(1).max(1000).optional(),
      startIndex: z.number().int().min(0).optional()
    })
  }, async input => {
    const ads = runtime();
    return toolResult(await ads.sponsoredProducts.listKeywords(input.profileId,input));
  });

  server.registerTool('ads_sp_get_keyword', {
    description: 'Fetch exactly one Sponsored Products keyword by its keywordId. Use the list tool to FIND by filters; use the get_* tool only when you already have the ID. Requires profileId (your Ads account profile — find via ads_list_profiles) and keywordId. Read-only.',
    inputSchema: z.object({
      profileId: z.string().min(1),
      keywordId: z.union([z.string(),z.number()])
    })
  }, async input => {
    const ads = runtime();
    return toolResult(await ads.sponsoredProducts.getKeyword(input.profileId,input.keywordId));
  });

  server.registerTool('ads_sp_list_targets', {
    description: 'List Sponsored Products product and category targets (ASIN- and category-based targeting) for one Ads profile. Use this to FIND targets by filters; use ads_sp_get_target only when you already have the targetId. Requires profileId (your Ads account profile — find via ads_list_profiles); filters: stateFilter, campaignIdFilter, adGroupIdFilter; page with pageSize and startIndex. Read-only.',
    inputSchema: z.object({
      profileId: z.string().min(1),
      stateFilter: z.enum(['ENABLED','PAUSED','ARCHIVED']).optional(),
      campaignIdFilter: z.array(z.union([z.string(),z.number()])).optional(),
      adGroupIdFilter: z.array(z.union([z.string(),z.number()])).optional(),
      pageSize: z.number().int().min(1).max(1000).optional(),
      startIndex: z.number().int().min(0).optional()
    })
  }, async input => {
    const ads = runtime();
    return toolResult(await ads.sponsoredProducts.listTargets(input.profileId,input));
  });

  server.registerTool('ads_sp_get_target', {
    description: 'Fetch exactly one Sponsored Products target by its targetId. Use the list tool to FIND by filters; use the get_* tool only when you already have the ID. Requires profileId (your Ads account profile — find via ads_list_profiles) and targetId. Read-only.',
    inputSchema: z.object({
      profileId: z.string().min(1),
      targetId: z.union([z.string(),z.number()])
    })
  }, async input => {
    const ads = runtime();
    return toolResult(await ads.sponsoredProducts.getTarget(input.profileId,input.targetId));
  });

  server.registerTool('ads_sp_list_product_ads', {
    description: 'List Sponsored Products product ads (the advertised ASINs) for one Ads profile. Use this to FIND ads by filters; use ads_sp_get_product_ad only when you already have the adId. Requires profileId (your Ads account profile — find via ads_list_profiles); filters: stateFilter, campaignIdFilter, adGroupIdFilter; page with pageSize and startIndex. Read-only.',
    inputSchema: z.object({
      profileId: z.string().min(1),
      stateFilter: z.enum(['ENABLED','PAUSED','ARCHIVED']).optional(),
      campaignIdFilter: z.array(z.union([z.string(),z.number()])).optional(),
      adGroupIdFilter: z.array(z.union([z.string(),z.number()])).optional(),
      pageSize: z.number().int().min(1).max(1000).optional(),
      startIndex: z.number().int().min(0).optional()
    })
  }, async input => {
    const ads = runtime();
    return toolResult(await ads.sponsoredProducts.listProductAds(input.profileId,input));
  });

  server.registerTool('ads_sp_get_product_ad', {
    description: 'Fetch exactly one Sponsored Products product ad by its adId. Use the list tool to FIND by filters; use the get_* tool only when you already have the ID. Requires profileId (your Ads account profile — find via ads_list_profiles) and adId. Read-only.',
    inputSchema: z.object({
      profileId: z.string().min(1),
      adId: z.union([z.string(),z.number()])
    })
  }, async input => {
    const ads = runtime();
    return toolResult(await ads.sponsoredProducts.getProductAd(input.profileId,input.adId));
  });


  server.registerTool('ads_check_program_eligibility', {
    description:
      'Check whether an advertiser account is eligible for Amazon Ads programs, optionally skipping billing checks. Use this for advertiser-level program eligibility; use ads_check_product_eligibility for per-product eligibility by ad type. Requires advertiserAccountId; skipAllBillingChecks is optional. Read-only.',
    inputSchema: z.object({
      advertiserAccountId: z.string().min(1),
      skipAllBillingChecks: z.boolean().optional()
    })
  }, async input => {
    const ads = runtime();
    return toolResult(await ads.officialMcp.eligibilityPrograms(
      input.advertiserAccountId,
      input.skipAllBillingChecks
    ));
  });

  server.registerTool('ads_check_product_eligibility', {
    description:
      'Check whether specific products are eligible to advertise for a given ad type. Use this for per-product checks (sp, sb, or sd); use ads_check_program_eligibility for advertiser-level program eligibility. Requires advertiserAccountId and productDetailsList with at least one product; adType is sp, sb, or sd; locale is optional. Read-only.',
    inputSchema: z.object({
      advertiserAccountId: z.string().min(1),
      productDetailsList: z.array(z.unknown()).min(1),
      adType: z.enum(['sp','sb','sd']),
      locale: z.string().optional()
    })
  }, async input => {
    const ads = runtime();
    return toolResult(await ads.officialMcp.productEligibility(
      input.advertiserAccountId,
      input.productDetailsList,
      input.adType,
      input.locale
    ));
  });

  server.registerTool('ads_create_campaign_report', {
    description:
      'Create a campaign-scoped unified report through the official Amazon Ads reporting workflow; report creation does not change campaign spend. Use this for campaign-scoped reports; use ads_create_report for general reports and ads_retrieve_report to fetch results of reports you already created. Requires advertiserAccountId and a reports array. Read-only.',
    inputSchema: z.object({
      advertiserAccountId: z.string().min(1),
      reports: z.array(z.unknown()).min(1)
    })
  }, async input => {
    const ads = runtime();
    return toolResult(await ads.officialMcp.createCampaignReport(
      input.advertiserAccountId,
      input.reports
    ));
  });

  server.registerTool('ads_create_report', {
    description:
      'Create a general unified Amazon Ads report through the official Ads reporting workflow; report creation does not change campaign spend. Use this for general reports; use ads_create_campaign_report for campaign-scoped reports and ads_retrieve_report to fetch results. Requires advertiserAccountId and a reports array. Read-only.',
    inputSchema: z.object({
      advertiserAccountId: z.string().min(1),
      reports: z.array(z.unknown()).min(1)
    })
  }, async input => {
    const ads = runtime();
    return toolResult(await ads.officialMcp.createReport(
      input.advertiserAccountId,
      input.reports
    ));
  });

  server.registerTool('ads_retrieve_report', {
    description:
      'Fetch the results of one or more already-created unified Amazon Ads reports. Use this only after ads_create_report or ads_create_campaign_report has created a report; it accepts up to 50 reportIds. Requires reportIds (max 50). Read-only.',
    inputSchema: z.object({
      reportIds: z.array(z.string().min(1)).min(1).max(50)
    })
  }, async input => {
    const ads = runtime();
    return toolResult(await ads.officialMcp.retrieveReport(input.reportIds));
  });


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
    )
  }, async input => {
    const ads = runtime();
    return toolResult(await ads.sponsoredProductsWrites.updateCampaign(
      input.profileId,
      input
    ));
  });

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
    )
  }, async input => {
    const ads = runtime();
    return toolResult(await ads.sponsoredProductsWrites.updateAdGroup(
      input.profileId,
      input
    ));
  });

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
    )
  }, async input => {
    const ads = runtime();
    return toolResult(await ads.sponsoredProductsWrites.updateKeyword(
      input.profileId,
      input
    ));
  });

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
    })
  }, async input => {
    const ads = runtime();
    return toolResult(await ads.sponsoredProductsWrites.createKeyword(
      input.profileId,
      input
    ));
  });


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
    })
  }, async input => {
    const ads=runtime();
    return toolResult(await ads.sponsoredBrands.listCampaigns(
      input.profileId,
      input
    ));
  });

  server.registerTool('ads_sb_get_campaign', {
    description:
      'Fetch exactly one Sponsored Brands campaign by its campaignId via the Unified API. Use the list tool to FIND by filters; use the get_* tool only when you already have the ID. Requires profileId (your Ads account profile — find via ads_list_profiles) and campaignId. Read-only.',
    inputSchema: z.object({
      profileId: z.string().min(1),
      campaignId: z.string().min(1)
    })
  }, async input => {
    const ads=runtime();
    return toolResult(await ads.sponsoredBrands.getCampaign(
      input.profileId,
      input.campaignId
    ));
  });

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
    )
  }, async input => {
    const ads=runtime();
    return toolResult(await ads.sponsoredBrands.updateCampaign(
      input.profileId,
      input
    ));
  });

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
    })
  }, async input => {
    const ads=runtime();
    return toolResult(await ads.sponsoredBrands.listAdGroups(
      input.profileId,
      input
    ));
  });

  server.registerTool('ads_sb_get_ad_group', {
    description:
      'Fetch exactly one Sponsored Brands ad group by its adGroupId via the Unified API. Use the list tool to FIND by filters; use the get_* tool only when you already have the ID. Requires profileId (your Ads account profile — find via ads_list_profiles) and adGroupId. Read-only.',
    inputSchema: z.object({
      profileId: z.string().min(1),
      adGroupId: z.string().min(1)
    })
  }, async input => {
    const ads=runtime();
    return toolResult(await ads.sponsoredBrands.getAdGroup(
      input.profileId,
      input.adGroupId
    ));
  });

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
    )
  }, async input => {
    const ads=runtime();
    return toolResult(await ads.sponsoredBrands.updateAdGroup(
      input.profileId,
      input
    ));
  });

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
    })
  }, async input => {
    const ads=runtime();
    return toolResult(await ads.sponsoredBrands.listAds(
      input.profileId,
      input
    ));
  });

  server.registerTool('ads_sb_get_ad', {
    description:
      'Fetch exactly one Sponsored Brands ad by its adId via the Unified API. Use the list tool to FIND by filters; use the get_* tool only when you already have the ID. Requires profileId (your Ads account profile — find via ads_list_profiles) and adId. Read-only.',
    inputSchema: z.object({
      profileId: z.string().min(1),
      adId: z.string().min(1)
    })
  }, async input => {
    const ads=runtime();
    return toolResult(await ads.sponsoredBrands.getAd(
      input.profileId,
      input.adId
    ));
  });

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
    )
  }, async input => {
    const ads=runtime();
    return toolResult(await ads.sponsoredBrands.updateAd(
      input.profileId,
      input
    ));
  });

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
    })
  }, async input => {
    const ads=runtime();
    return toolResult(await ads.sponsoredBrands.listTargets(
      input.profileId,
      input
    ));
  });

  server.registerTool('ads_sb_get_target', {
    description:
      'Fetch exactly one Sponsored Brands target by its targetId via the Unified API. Use the list tool to FIND by filters; use the get_* tool only when you already have the ID. Requires profileId (your Ads account profile — find via ads_list_profiles) and targetId. Read-only.',
    inputSchema: z.object({
      profileId: z.string().min(1),
      targetId: z.string().min(1)
    })
  }, async input => {
    const ads=runtime();
    return toolResult(await ads.sponsoredBrands.getTarget(
      input.profileId,
      input.targetId
    ));
  });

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
    )
  }, async input => {
    const ads=runtime();
    return toolResult(await ads.sponsoredBrands.updateTarget(
      input.profileId,
      input
    ));
  });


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
    })
  }, async input => {
    const ads=runtime();
    return toolResult(await ads.sponsoredBrands.createCampaign(
      input.profileId,
      input
    ));
  });

  server.registerTool('ads_sb_create_ad_group', {
    description:
      'Create one Sponsored Brands ad group inside a campaign via the Unified API. Find the campaignId first with ads_sb_list_campaigns. Requires profileId (your Ads account profile — find via ads_list_profiles), campaignId, name, and approved true; state is optional. Mutating: changes live Amazon data. Requires owner approval — confirm with the user before calling.',
    inputSchema: z.object({
      profileId: z.string().min(1),
      campaignId: z.string().min(1),
      name: z.string().min(1),
      state: z.enum(['ENABLED','PAUSED']).optional(),
      approved: z.literal(true)
    })
  }, async input => {
    const ads=runtime();
    return toolResult(await ads.sponsoredBrands.createAdGroup(
      input.profileId,
      input
    ));
  });

  server.registerTool('ads_sb_create_target', {
    description:
      'Create one Sponsored Brands target via the Unified API: a keyword, product, product-category, or theme target. Find the adGroupId first with ads_sb_list_ad_groups. Requires profileId, kind (KEYWORD, PRODUCT, PRODUCT_CATEGORY, THEME), adGroupId, and approved true; each kind has its own fields (keyword and matchType, or productId). Mutating: changes live Amazon data. Requires owner approval — confirm with the user before calling.',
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
    })
  }, async input => {
    const ads=runtime();
    return toolResult(await ads.sponsoredBrands.createTarget(
      input.profileId,
      input.target
    ));
  });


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
    })
  },async input=>{
    const ads=runtime();
    return toolResult(await ads.sponsoredBrands.createAd(
      input.profileId,
      input
    ));
  });


  server.registerTool('ads_sb_delete_campaign',{
    description:
      'Delete one Sponsored Brands campaign via the Unified API. Find the campaignId first with ads_sb_list_campaigns. Requires profileId, campaignId, and approved true. Mutating: changes live Amazon data. Requires owner approval — confirm with the user before calling.',
    inputSchema:z.object({
      profileId:z.string().min(1),
      campaignId:z.string().min(1),
      approved:z.literal(true)
    })
  },async input=>{
    const ads=runtime();
    return toolResult(await ads.sponsoredBrands.deleteCampaign(
      input.profileId,input.campaignId,input.approved
    ));
  });

  server.registerTool('ads_sb_delete_ad_group',{
    description:
      'Delete one Sponsored Brands ad group via the Unified API. Find the adGroupId first with ads_sb_list_ad_groups. Requires profileId, adGroupId, and approved true. Mutating: changes live Amazon data. Requires owner approval — confirm with the user before calling.',
    inputSchema:z.object({
      profileId:z.string().min(1),
      adGroupId:z.string().min(1),
      approved:z.literal(true)
    })
  },async input=>{
    const ads=runtime();
    return toolResult(await ads.sponsoredBrands.deleteAdGroup(
      input.profileId,input.adGroupId,input.approved
    ));
  });

  server.registerTool('ads_sb_delete_ad',{
    description:
      'Delete one Sponsored Brands ad via the Unified API. Find the adId first with ads_sb_list_ads. Requires profileId, adId, and approved true. Mutating: changes live Amazon data. Requires owner approval — confirm with the user before calling.',
    inputSchema:z.object({
      profileId:z.string().min(1),
      adId:z.string().min(1),
      approved:z.literal(true)
    })
  },async input=>{
    const ads=runtime();
    return toolResult(await ads.sponsoredBrands.deleteAd(
      input.profileId,input.adId,input.approved
    ));
  });

  server.registerTool('ads_sb_delete_target',{
    description:
      'Delete one Sponsored Brands target via the Unified API. Find the targetId first with ads_sb_list_targets. Requires profileId, targetId, and approved true. Mutating: changes live Amazon data. Requires owner approval — confirm with the user before calling.',
    inputSchema:z.object({
      profileId:z.string().min(1),
      targetId:z.string().min(1),
      approved:z.literal(true)
    })
  },async input=>{
    const ads=runtime();
    return toolResult(await ads.sponsoredBrands.deleteTarget(
      input.profileId,input.targetId,input.approved
    ));
  });


  server.registerTool('ads_sd_list_campaigns',{
    description:
      'List Sponsored Display campaigns — audience and retargeting display ads shown on and off Amazon. Use this to see current SD campaigns; use ads_sd_create_campaign to add a new one. Requires profileId (your Ads account profile — find via ads_list_profiles). Read-only.',
    inputSchema:z.object({
      profileId:z.string().min(1)
    })
  },async input=>{
    const ads=runtime();
    return toolResult(await ads.sponsoredDisplay.listCampaigns(
      input.profileId
    ));
  });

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
    })
  },async input=>{
    const ads=runtime();
    return toolResult(await ads.sponsoredDisplay.createCampaign(
      input.profileId,
      input
    ));
  });

  server.registerTool('ads_sd_list_ad_groups',{
    description:
      'List Sponsored Display ad groups. Use this to see current SD ad groups; use ads_sd_create_ad_group to add a new one. Requires profileId (your Ads account profile — find via ads_list_profiles). Read-only.',
    inputSchema:z.object({
      profileId:z.string().min(1)
    })
  },async input=>{
    const ads=runtime();
    return toolResult(await ads.sponsoredDisplay.listAdGroups(
      input.profileId
    ));
  });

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
    })
  },async input=>{
    const ads=runtime();
    return toolResult(await ads.sponsoredDisplay.createAdGroup(
      input.profileId,
      input
    ));
  });

  server.registerTool('ads_sd_list_product_ads',{
    description:
      'List Sponsored Display product and display ads. This tool is read-only; creation is not yet enabled for SD product ads. Requires profileId (your Ads account profile — find via ads_list_profiles). Read-only.',
    inputSchema:z.object({
      profileId:z.string().min(1)
    })
  },async input=>{
    const ads=runtime();
    return toolResult(await ads.sponsoredDisplay.listProductAds(
      input.profileId
    ));
  });

  server.registerTool('ads_sd_list_targets',{
    description:
      'List Sponsored Display targets. Use this to FIND existing targets; use ads_sd_create_audience_target to add a new audience target. Requires profileId (your Ads account profile — find via ads_list_profiles). Read-only.',
    inputSchema:z.object({
      profileId:z.string().min(1)
    })
  },async input=>{
    const ads=runtime();
    return toolResult(await ads.sponsoredDisplay.listTargets(
      input.profileId
    ));
  });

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
    })
  },async input=>{
    const ads=runtime();
    return toolResult(await ads.sponsoredDisplay.createAudienceTarget(
      input.profileId,
      input
    ));
  });

  server.registerTool('ads_sd_list_audience_taxonomy',{
    description:
      'List Sponsored Display audience taxonomy categories to browse available audiences. Use this to FIND audience IDs before creating an audience target with ads_sd_create_audience_target. Requires profileId (your Ads account profile — find via ads_list_profiles); categoryPath is optional for drilling into subcategories. Read-only.',
    inputSchema:z.object({
      profileId:z.string().min(1),
      categoryPath:z.array(z.string().min(1)).max(20).optional()
    })
  },async input=>{
    const ads=runtime();
    return toolResult(await ads.sponsoredDisplay.listAudienceTaxonomy(
      input.profileId,
      input.categoryPath??[]
    ));
  });

}
