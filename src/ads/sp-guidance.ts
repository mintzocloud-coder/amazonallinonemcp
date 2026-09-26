import type { AdsClient, AdsOperation } from './client.js';

// Sponsored Products v3 bid guidance — read-only recommendation endpoints.
// Contract: amzn/ads-advanced-tools-docs Postman collection
// (Amazon_Ads_API.postman_collection.json):
//   POST /sp/targets/keywords/recommendations  (Keyword Recommendation)
//   POST /sp/targets/bid/recommendations       (Theme-based bid recommendations)
//   POST /sp/targets/products/recommendations  (Product recommendations)
//   POST /sp/targets/categories/recommendations(Category recommendations)
//   POST /sp/campaigns/budgetRecommendations   (Budget recommendations)

function guidanceOp(
  id:string,
  path:string
):AdsOperation {
  return {
    id:`ads.sp.${id}.v3`,
    method:'POST',
    path,
    risk:'read',
    defaultRatePerSecond:1,
    defaultBurst:5
  };
}

export const OPS= {
  keywordRecommendations:guidanceOp(
    'keywordRecommendations',
    '/sp/targets/keywords/recommendations'
  ),
  bidRecommendations:guidanceOp(
    'bidRecommendations',
    '/sp/targets/bid/recommendations'
  ),
  productRecommendations:guidanceOp(
    'productRecommendations',
    '/sp/targets/products/recommendations'
  ),
  categoryRecommendations:guidanceOp(
    'categoryRecommendations',
    '/sp/targets/categories/recommendations'
  ),
  budgetRecommendations:guidanceOp(
    'budgetRecommendations',
    '/sp/campaigns/budgetRecommendations'
  )
} as const;

export type SpKeywordRecommendationType='KEYWORDS_FOR_ASINS';
export type SpKeywordRecommendationSortDimension='CLICKS';
export type SpBidRecommendationType='BIDS_FOR_EXISTING_AD_GROUP';

export interface SpTargetingExpression {
  type:string;
  value:string;
}

export class SponsoredProductsGuidanceService {
  constructor(private readonly client:AdsClient) {}

  keywordRecommendations(
    profileId:string,
    input:{
      recommendationType?:SpKeywordRecommendationType;
      asins?:string[];
      sortDimension?:SpKeywordRecommendationSortDimension;
      maxRecommendations?:number;
      locale?:string;
    }={}
  ) {
    return this.client.request(
      OPS.keywordRecommendations,
      profileId,
      {
        body:{
          ...(input.recommendationType!==undefined
            ? {recommendationType:input.recommendationType}
            : {}),
          ...(input.asins!==undefined
            ? {asins:input.asins}
            : {}),
          ...(input.sortDimension!==undefined
            ? {sortDimension:input.sortDimension}
            : {}),
          ...(input.maxRecommendations!==undefined
            ? {maxRecommendations:input.maxRecommendations}
            : {}),
          ...(input.locale!==undefined
            ? {locale:input.locale}
            : {})
        }
      }
    );
  }

  bidRecommendations(
    profileId:string,
    input:{
      recommendationType?:SpBidRecommendationType;
      targetingExpressions?:SpTargetingExpression[];
      campaignId?:string|number;
      adGroupId?:string|number;
    }={}
  ) {
    return this.client.request(
      OPS.bidRecommendations,
      profileId,
      {
        body:{
          ...(input.recommendationType!==undefined
            ? {recommendationType:input.recommendationType}
            : {}),
          ...(input.targetingExpressions!==undefined
            ? {targetingExpressions:input.targetingExpressions}
            : {}),
          ...(input.campaignId!==undefined
            ? {campaignId:input.campaignId}
            : {}),
          ...(input.adGroupId!==undefined
            ? {adGroupId:input.adGroupId}
            : {})
        }
      }
    );
  }

  productRecommendations(
    profileId:string,
    input:{
      adAsins:string[];
      locale?:string;
      count?:number;
      cursor?:string;
    }
  ) {
    return this.client.request(
      OPS.productRecommendations,
      profileId,
      {
        body:{
          adAsins:input.adAsins,
          ...(input.locale!==undefined
            ? {locale:input.locale}
            : {}),
          ...(input.count!==undefined
            ? {count:input.count}
            : {}),
          ...(input.cursor!==undefined
            ? {cursor:input.cursor}
            : {})
        }
      }
    );
  }

  categoryRecommendations(
    profileId:string,
    input:{
      asins:string[];
      includeAncestor?:boolean;
    }
  ) {
    return this.client.request(
      OPS.categoryRecommendations,
      profileId,
      {
        body:{
          asins:input.asins,
          ...(input.includeAncestor!==undefined
            ? {includeAncestor:input.includeAncestor}
            : {})
        }
      }
    );
  }

  budgetRecommendations(
    profileId:string,
    input:{
      campaignIds:Array<string|number>;
    }
  ) {
    return this.client.request(
      OPS.budgetRecommendations,
      profileId,
      {
        body:{
          campaignIds:input.campaignIds
        }
      }
    );
  }
}
