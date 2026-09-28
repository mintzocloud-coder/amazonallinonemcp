import type { AdsClient, AdsOperation } from './client.js';

/**
 * Sponsored Products READ operations — official SP v3 API.
 *
 * Migrated 2026-09-28 from deprecated SP v2 to SP v3.
 * Verified against the official Amazon Ads Postman collection
 * (amzn/ads-advanced-tools-docs) and the amazon-ad-api SDK reference.
 *
 * v3 changes vs v2:
 * - List operations are POST /sp/{resource}/list with a JSON request body
 *   (v2 was GET with query-string filters).
 * - Filters use {include:[...]} objects; stateFilter is {include:[...]}.
 * - matchTypeFilter is an array (v2 accepted a single scalar).
 * - Pagination uses maxResults/nextToken (v2 used pageSize/startIndex).
 * - Detail operations are GET /sp/{resource}/{id} (v3 by-ID).
 */

type AdState = 'ENABLED' | 'PAUSED' | 'ARCHIVED';
type MatchType = 'EXACT' | 'PHRASE' | 'BROAD';

function op(id: string, method: 'GET' | 'POST', path: string, title: string): AdsOperation {
  return {
    id: `ads.sp.${id}`,
    method,
    path,
    risk: 'read',
    defaultRatePerSecond: 1,
    defaultBurst: 5,
  };
}

export const OPS = {
  listCampaigns: op('listCampaigns.v3', 'POST', '/sp/campaigns/list', 'List SP campaigns (v3)'),
  getCampaign: op('getCampaign.v3', 'GET', '/sp/campaigns/{id}', 'Get SP campaign (v3)'),
  listAdGroups: op('listAdGroups.v3', 'POST', '/sp/adGroups/list', 'List SP ad groups (v3)'),
  getAdGroup: op('getAdGroup.v3', 'GET', '/sp/adGroups/{id}', 'Get SP ad group (v3)'),
  listKeywords: op('listKeywords.v3', 'POST', '/sp/keywords/list', 'List SP keywords (v3)'),
  getKeyword: op('getKeyword.v3', 'GET', '/sp/keywords/{id}', 'Get SP keyword (v3)'),
  listTargets: op('listTargets.v3', 'POST', '/sp/targets/list', 'List SP targets (v3)'),
  getTarget: op('getTarget.v3', 'GET', '/sp/targets/{id}', 'Get SP target (v3)'),
  listProductAds: op('listProductAds.v3', 'POST', '/sp/productAds/list', 'List SP product ads (v3)'),
  getProductAd: op('getProductAd.v3', 'GET', '/sp/productAds/{id}', 'Get SP product ad (v3)'),
} as const;

export interface SpListBaseOptions {
  stateFilter?: AdState[];
  campaignIdFilter?: (string | number)[];
  adGroupIdFilter?: (string | number)[];
  maxResults?: number;
  nextToken?: string;
}

/** v3 include-filter: {include:[...]} (ids are sent as strings). */
function includeFilter(values: (string | number)[] | undefined): { include: string[] } | undefined {
  if (!values || values.length === 0) return undefined;
  return { include: values.map(String) };
}

function stateFilterBody(states: AdState[] | undefined): { include: AdState[] } | undefined {
  if (!states || states.length === 0) return undefined;
  return { include: states };
}

function pageBody(opts: { maxResults?: number; nextToken?: string }): Record<string, unknown> {
  const body: Record<string, unknown> = {};
  if (opts.maxResults !== undefined) body.maxResults = opts.maxResults;
  if (opts.nextToken !== undefined) body.nextToken = opts.nextToken;
  return body;
}

export class SponsoredProductsReadService {
  constructor(private client: AdsClient) {}

  listCampaigns(profileId: string, opts: {
    stateFilter?: AdState[];
    campaignIdFilter?: (string | number)[];
    maxResults?: number;
    nextToken?: string;
  } = {}) {
    return this.client.request(OPS.listCampaigns, profileId, {
      body: {
        ...pageBody(opts),
        stateFilter: stateFilterBody(opts.stateFilter),
        campaignIdFilter: includeFilter(opts.campaignIdFilter),
      },
    });
  }

  getCampaign(profileId: string, id: string | number) {
    return this.client.request({ ...OPS.getCampaign, path: `/sp/campaigns/${id}` }, profileId);
  }

  listAdGroups(profileId: string, opts: SpListBaseOptions = {}) {
    return this.client.request(OPS.listAdGroups, profileId, {
      body: {
        ...pageBody(opts),
        stateFilter: stateFilterBody(opts.stateFilter),
        campaignIdFilter: includeFilter(opts.campaignIdFilter),
        adGroupIdFilter: includeFilter(opts.adGroupIdFilter),
      },
    });
  }

  getAdGroup(profileId: string, id: string | number) {
    return this.client.request({ ...OPS.getAdGroup, path: `/sp/adGroups/${id}` }, profileId);
  }

  listKeywords(profileId: string, opts: SpListBaseOptions & {
    keywordIdFilter?: (string | number)[];
    matchTypeFilter?: MatchType[];
  } = {}) {
    return this.client.request(OPS.listKeywords, profileId, {
      body: {
        ...pageBody(opts),
        stateFilter: stateFilterBody(opts.stateFilter),
        campaignIdFilter: includeFilter(opts.campaignIdFilter),
        adGroupIdFilter: includeFilter(opts.adGroupIdFilter),
        keywordIdFilter: includeFilter(opts.keywordIdFilter),
        matchTypeFilter: opts.matchTypeFilter && opts.matchTypeFilter.length > 0
          ? [...opts.matchTypeFilter]
          : undefined,
      },
    });
  }

  getKeyword(profileId: string, id: string | number) {
    return this.client.request({ ...OPS.getKeyword, path: `/sp/keywords/${id}` }, profileId);
  }

  listTargets(profileId: string, opts: SpListBaseOptions = {}) {
    return this.client.request(OPS.listTargets, profileId, {
      body: {
        ...pageBody(opts),
        stateFilter: stateFilterBody(opts.stateFilter),
        campaignIdFilter: includeFilter(opts.campaignIdFilter),
        adGroupIdFilter: includeFilter(opts.adGroupIdFilter),
      },
    });
  }

  getTarget(profileId: string, id: string | number) {
    return this.client.request({ ...OPS.getTarget, path: `/sp/targets/${id}` }, profileId);
  }

  listProductAds(profileId: string, opts: SpListBaseOptions = {}) {
    return this.client.request(OPS.listProductAds, profileId, {
      body: {
        ...pageBody(opts),
        stateFilter: stateFilterBody(opts.stateFilter),
        campaignIdFilter: includeFilter(opts.campaignIdFilter),
        adGroupIdFilter: includeFilter(opts.adGroupIdFilter),
      },
    });
  }

  getProductAd(profileId: string, id: string | number) {
    return this.client.request({ ...OPS.getProductAd, path: `/sp/productAds/${id}` }, profileId);
  }
}
