import { assertExecutionAllowed } from '../core/policy.js';
import type { AdsClient, AdsOperation } from './client.js';

// Ads recommendations.
// Endpoints:
//   GET  /sp/campaign/recommendations    Sponsored Products campaign
//                                        recommendations (read)
//   POST /sp/campaign/recommendations    fetch SP campaign recommendations
//                                        (read, filterable body)
//   POST /recommendations/list          tactical recommendations beta (read)
//   POST /recommendations/apply         APPLY Amazon's suggested changes.
//                                        MUTATING: changes live campaigns.
//   PUT  /recommendations/{recommendationId}  update a recommendation
//                                        (mutating)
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

const OPS={
  spCampaignRecommendations:op(
    'sp.campaign.recommendations',
    'GET',
    '/sp/campaign/recommendations'
  ),
  spFetchCampaignRecommendations:op(
    'sp.campaign.recommendations.fetch',
    'POST',
    '/sp/campaign/recommendations'
  ),
  listRecommendations:op(
    'list',
    'POST',
    '/recommendations/list'
  ),
  applyRecommendations:op(
    'apply',
    'POST',
    '/recommendations/apply',
    'high-risk-write'
  ),
  updateRecommendation:op(
    'update',
    'PUT',
    '/recommendations/{recommendationId}',
    'high-risk-write'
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

  spFetchCampaignRecommendations(
    profileId:string,
    input:{
      campaignIds?:Array<string|number>;
      adGroupIds?:Array<string|number>;
      pageSize?:number;
      nextToken?:string;
    }={}
  ) {
    return this.client.request<
      Record<string,unknown>
    >(
      OPS.spFetchCampaignRecommendations,
      profileId,
      {
        body:{
          ...(input.campaignIds!==undefined
            ? {campaignIds:input.campaignIds}
            : {}),
          ...(input.adGroupIds!==undefined
            ? {adGroupIds:input.adGroupIds}
            : {}),
          ...(input.pageSize!==undefined
            ? {pageSize:input.pageSize}
            : {}),
          ...(input.nextToken!==undefined
            ? {nextToken:input.nextToken}
            : {})
        }
      }
    );
  }

  listRecommendations(
    profileId:string,
    input:{
      payload?:Record<string,unknown>;
    }={}
  ) {
    return this.client.request<
      Record<string,unknown>
    >(
      OPS.listRecommendations,
      profileId,
      {body:input.payload??{}}
    );
  }

  async applyRecommendations(
    profileId:string,
    input:{
      recommendations:Array<Record<string,unknown>>;
      approved?:boolean;
    }
  ) {
    assertExecutionAllowed({
      risk:'high-risk-write',
      approved:input.approved
    });
    return this.client.request<
      Record<string,unknown>
    >(
      OPS.applyRecommendations,
      profileId,
      {
        body:{recommendations:input.recommendations}
      }
    );
  }

  async updateRecommendation(
    profileId:string,
    input:{
      recommendationId:string|number;
      payload:Record<string,unknown>;
      approved?:boolean;
    }
  ) {
    assertExecutionAllowed({
      risk:'high-risk-write',
      approved:input.approved
    });
    return this.client.request<
      Record<string,unknown>
    >(
      {
        ...OPS.updateRecommendation,
        path:OPS.updateRecommendation.path.replace(
          '{recommendationId}',
          encodeURIComponent(String(input.recommendationId))
        )
      },
      profileId,
      {body:input.payload}
    );
  }
}
