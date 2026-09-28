import type { AdsClient, AdsOperation } from './client.js';

// Brand Stores (Amazon Stores) read APIs.
// Contract: official Amazon Ads API.
//   POST /brand/stores/v1/stores/list       list brand stores (v1; replaces deprecated GET /v2/stores)
//   POST /stores/{brandEntityId}/insights   store insight metrics (unchanged; not deprecated)
// The v1 stores/list endpoint was confirmed via the Amazon Ads API changelog
// (Fivetran, May 2026: "GET /v2/stores is being replaced by
// /brand/stores/v1/stores/list"). Request/response follow the standard
// Amazon Ads list pattern: {maxResults, nextToken} request body and
// {stores:[...], nextToken} response envelope.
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
  listStores:op('list','POST','/brand/stores/v1/stores/list'),
  storeInsights:op(
    'insights',
    'POST',
    '/stores/{brandEntityId}/insights'
  )
} as const;

export interface BrandStoreListResponse {
  stores:Array<Record<string,unknown>>;
  nextToken?:string;
}

export class BrandStoresService {
  constructor(private readonly client:AdsClient) {}

  listStores(profileId:string, opts:{maxResults?:number;nextToken?:string}={}) {
    return this.client.request<BrandStoreListResponse>(
      OPS.listStores,
      profileId,
      {
        body:{
          ...(opts.maxResults!==undefined?{maxResults:opts.maxResults}:{}),
          ...(opts.nextToken!==undefined?{nextToken:opts.nextToken}:{})
        }
      }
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
