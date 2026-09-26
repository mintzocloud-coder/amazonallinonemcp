import type { AdsClient, AdsOperation } from './client.js';

// Brand Stores (Amazon Stores) read APIs.
// Contract: amzn/ads-advanced-tools-docs Postman collection
// (Amazon_Ads_API.postman_collection.json), "Sponsored Brands > Stores":
//   GET  /v2/stores                         list brand stores
//   POST /stores/{brandEntityId}/insights   store insight metrics
function op(
  id:string,
  method:AdsOperation['method'],
  path:string
):AdsOperation {
  return {
    id:`ads.stores.${id}`,
    method,
    path,
    risk:'read',
    defaultRatePerSecond:1,
    defaultBurst:5
  };
}

export const OPS= {
  listStores:op('list','GET','/v2/stores'),
  storeInsights:op(
    'insights',
    'POST',
    '/stores/{brandEntityId}/insights'
  )
} as const;

export class BrandStoresService {
  constructor(private readonly client:AdsClient) {}

  listStores(profileId:string) {
    return this.client.request<
      Array<Record<string,unknown>>
    >(
      OPS.listStores,
      profileId
    );
  }

  storeInsights(
    profileId:string,
    input:{
      brandEntityId:string;
      startDate:string;
      endDate:string;
      dimension?:string;
      metrics?:string[];
    }
  ) {
    return this.client.request<
      Record<string,unknown>
    >(
      {
        ...OPS.storeInsights,
        path:OPS.storeInsights.path.replace(
          '{brandEntityId}',
          encodeURIComponent(input.brandEntityId)
        )
      },
      profileId,
      {
        body:{
          startDate:input.startDate,
          endDate:input.endDate,
          ...(input.dimension!==undefined
            ? {dimension:input.dimension}
            : {}),
          ...(input.metrics!==undefined
            ? {metrics:input.metrics}
            : {})
        }
      }
    );
  }
}
