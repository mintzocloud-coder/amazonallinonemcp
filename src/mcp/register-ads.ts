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
      'List Amazon Ads profiles discovered for the linked regional Ads account.',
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
      'Refresh Amazon Ads profiles from the linked regional endpoint. Read only.',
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
      'Show whether Amazon Ads is linked and which profile is currently selected.',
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
    description: 'List Sponsored Products campaigns for an Ads profile.',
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
    description: 'Get one Sponsored Products campaign by ID.',
    inputSchema: z.object({
      profileId: z.string().min(1),
      campaignId: z.union([z.string(),z.number()])
    })
  }, async input => {
    const ads = runtime();
    return toolResult(await ads.sponsoredProducts.getCampaign(input.profileId,input.campaignId));
  });

  server.registerTool('ads_sp_list_ad_groups', {
    description: 'List Sponsored Products ad groups for an Ads profile.',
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
    description: 'Get one Sponsored Products ad group by ID.',
    inputSchema: z.object({
      profileId: z.string().min(1),
      adGroupId: z.union([z.string(),z.number()])
    })
  }, async input => {
    const ads = runtime();
    return toolResult(await ads.sponsoredProducts.getAdGroup(input.profileId,input.adGroupId));
  });

  server.registerTool('ads_sp_list_keywords', {
    description: 'List Sponsored Products keywords for an Ads profile.',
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
    description: 'Get one Sponsored Products keyword by ID.',
    inputSchema: z.object({
      profileId: z.string().min(1),
      keywordId: z.union([z.string(),z.number()])
    })
  }, async input => {
    const ads = runtime();
    return toolResult(await ads.sponsoredProducts.getKeyword(input.profileId,input.keywordId));
  });

  server.registerTool('ads_sp_list_targets', {
    description: 'List Sponsored Products targets for an Ads profile.',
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
    description: 'Get one Sponsored Products target by ID.',
    inputSchema: z.object({
      profileId: z.string().min(1),
      targetId: z.union([z.string(),z.number()])
    })
  }, async input => {
    const ads = runtime();
    return toolResult(await ads.sponsoredProducts.getTarget(input.profileId,input.targetId));
  });

  server.registerTool('ads_sp_list_product_ads', {
    description: 'List Sponsored Products product ads for an Ads profile.',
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
    description: 'Get one Sponsored Products product ad by ID.',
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
      'Check advertiser eligibility for Amazon Ads programs through the official Amazon Ads MCP server.',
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
      'Check product advertising eligibility through the official Amazon Ads MCP server.',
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
      'Create a unified Amazon Ads campaign report through the official Ads MCP reporting workflow. This does not change campaign spend.',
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
      'Create a unified Amazon Ads report through the official Ads MCP reporting workflow. This does not change campaign spend.',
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
      'Retrieve one or more unified Amazon Ads reports created through the official Ads MCP workflow.',
    inputSchema: z.object({
      reportIds: z.array(z.string().min(1)).min(1).max(50)
    })
  }, async input => {
    const ads = runtime();
    return toolResult(await ads.officialMcp.retrieveReport(input.reportIds));
  });


  server.registerTool('ads_sp_update_campaign', {
    description:
      'Update Sponsored Products campaign name/state/daily budget. Requires a one-time owner approval token scoped to this tool + seller + profileId, then verifies via read-back.',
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
      'Update Sponsored Products ad-group name/state/default bid. Requires one-time owner approval and read-back verification.',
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
      'Update Sponsored Products keyword state/bid. Requires one-time owner approval and read-back verification.',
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
      'Create a Sponsored Products keyword. Requires one-time owner approval, persistent idempotency, and read-back verification.',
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
      'List Sponsored Brands campaigns through the current Amazon Ads Unified API (/adsApi/v1/query/campaigns).',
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
      'Get exactly one Sponsored Brands campaign by campaignId through the Unified API.',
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
      'Update a Sponsored Brands campaign through the Unified API. Requires one-time owner approval and authoritative query-by-ID read-back verification.',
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
      'List Sponsored Brands ad groups through the current Amazon Ads Unified API.',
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
      'Get exactly one Sponsored Brands ad group by ID through the Unified API.',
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
      'Update Sponsored Brands ad-group name/state through the Unified API. Requires one-time owner approval and read-back verification.',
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
      'List Sponsored Brands ads through the current Amazon Ads Unified API.',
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
      'Get exactly one Sponsored Brands ad by ID through the Unified API.',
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
      'Update Sponsored Brands ad name/state through the Unified API. Requires one-time owner approval and query-by-ID verification.',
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
      'List Sponsored Brands keyword/product/category/theme targets through the current Amazon Ads Unified API.',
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
      'Get exactly one Sponsored Brands target by ID through the Unified API.',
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
      'Update Sponsored Brands target state/bid through the Unified API. Requires one-time owner approval and read-back verification.',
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
      'Create one Sponsored Brands campaign through the current Amazon Ads Unified API. Requires one-time owner approval, mutation idempotency, and exact campaign read-back verification.',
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
      'Create one Sponsored Brands ad group through the Unified API. Requires one-time owner approval and exact ad-group read-back verification.',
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
      'Create one Sponsored Brands keyword, product-ASIN, or theme target through the Unified API. Requires one-time owner approval and exact target read-back verification.',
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
      'Create one Sponsored Brands Unified API COMPONENT ad using a strictly typed creative format: auto collection, manual collection, product collection, video/brand video, store spotlight, or brand gallery. Requires one-time owner approval and exact ad read-back verification.',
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
      'Delete one Sponsored Brands campaign through the current Unified API. Requires one-time owner approval; verification accepts either no query result or terminal ARCHIVED state.',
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
      'Delete one Sponsored Brands ad group through the Unified API. Requires one-time owner approval and terminal read-back verification.',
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
      'Delete one Sponsored Brands ad through the Unified API. Requires one-time owner approval and terminal read-back verification.',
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
      'Delete one Sponsored Brands target through the Unified API. Requires one-time owner approval and terminal read-back verification.',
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
      'List current Sponsored Display v3 campaigns from the official /sd/campaigns contract.',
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
      'Create one Sponsored Display v3 campaign using the current official Amazon /sd/campaigns contract. Requires one-time owner approval and campaign read-back verification.',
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
      'List current Sponsored Display v3 ad groups from /sd/adGroups.',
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
      'Create one Sponsored Display v3 IMAGE ad group using the official Amazon example contract. Requires one-time owner approval and ad-group read-back verification.',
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
      'List Sponsored Display v3 product/display ads from the current official /sd/productAds contract. This is read-only until seller-specific create payloads are fully verified.',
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
      'List Sponsored Display v3 targets from the current official /sd/targets contract.',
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
      'Create one Sponsored Display manual audience target using the official audience/audienceSameAs expression shape. Requires one-time owner approval and exact target read-back verification.',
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
      'List Sponsored Display audience taxonomy categories using /audiences/taxonomy/list with adType SD.',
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
