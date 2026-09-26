import type { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { z } from 'zod';
import type { AdsRuntime } from '../ads/runtime.js';
import { toolResult } from './result.js';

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

}
