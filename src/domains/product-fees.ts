import type { AmazonClient } from '../core/amazon-client.js';
import type { OperationDescriptor } from '../core/types.js';

const SKU:OperationDescriptor={
  id:'fees.getMyFeesEstimateForSKU.v0',
  method:'POST',
  path:'/products/fees/v0/listings/{sku}/feesEstimate',
  risk:'read',
  defaultRatePerSecond:1,
  defaultBurst:2
};
const ASIN:OperationDescriptor={
  id:'fees.getMyFeesEstimateForASIN.v0',
  method:'POST',
  path:'/products/fees/v0/items/{asin}/feesEstimate',
  risk:'read',
  defaultRatePerSecond:1,
  defaultBurst:2
};
const BATCH:OperationDescriptor={
  id:'fees.getMyFeesEstimate.v0',
  method:'POST',
  path:'/products/fees/v0/feesEstimate',
  risk:'read',
  defaultRatePerSecond:0.5,
  defaultBurst:1
};

export class ProductFeesService {
  constructor(private readonly client:AmazonClient) {}

  forSku(marketplaceId:string,sku:string,body:unknown) {
    return this.client.request(
      {...SKU,path:SKU.path.replace('{sku}',encodeURIComponent(sku))},
      marketplaceId,
      {body}
    );
  }

  forAsin(marketplaceId:string,asin:string,body:unknown) {
    return this.client.request(
      {...ASIN,path:ASIN.path.replace('{asin}',encodeURIComponent(asin))},
      marketplaceId,
      {body}
    );
  }

  batch(marketplaceId:string,body:unknown) {
    return this.client.request(BATCH,marketplaceId,{body});
  }
}
