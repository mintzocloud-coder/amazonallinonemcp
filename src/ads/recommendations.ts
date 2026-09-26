import type { AdsClient, AdsOperation } from './client.js';

// Ads recommendations.
//
// Contract verification (amzn/ads-advanced-tools-docs Postman collections,
// main branch, fetched 2026-09-26 — grepped programmatically):
//   GET /sp/campaign/recommendations  REAL. Official ConsolidatedRecommendationsApi
//                                    ("GetCampaignRecommendations"); documented in the
//                                    official Ads API reference and mirrored by the
//                                    community SDKs built from it (denisneuf/python-amazon-ad-api,
//                                    cedricziel/amzn-sponsored-products-api-php).
//   POST /sp/campaign/recommendations  NOT in the official collections or docs —
//                                    REMOVED (was the ads_sp_fetch_campaign_recommendations tool).
//   POST /recommendations/list       NOT in the official contracts — REMOVED
//                                    (was the ads_list_recommendations tool).
//   POST /recommendations/apply      NOT in the official contracts — REMOVED
//                                    (was the ads_apply_recommendations tool).
//   PUT /recommendations/{recommendationId}  NOT in the official contracts — REMOVED
//                                    (was the ads_update_recommendation tool).
//
// Only the GET consolidated-recommendations read remains.
function op(
  id:string,
  method:AdsOperation['method'],
  path:string,
  risk:AdsOperation['risk']='read'
):AdsOperation {
  return {
    id:`ads.recommendations.${id}`,
    method,
    path,
    risk,
    defaultRatePerSecond:1,
    defaultBurst:5
  };
}

export const OPS= {
  spCampaignRecommendations:op(
    'sp.campaign.recommendations',
    'GET',
    '/sp/campaign/recommendations'
  )
} as const;

export class RecommendationsService {
  constructor(private readonly client:AdsClient) {}

  spCampaignRecommendations(profileId:string) {
    return this.client.request<
      Array<Record<string,unknown>>
    >(
      OPS.spCampaignRecommendations,
      profileId
    );
  }
}
