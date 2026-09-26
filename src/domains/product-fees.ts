import type { AmazonClient } from '../core/amazon-client.js';
import type { OperationDescriptor } from '../core/types.js';

export const SKU:OperationDescriptor={
  id:'fees.getMyFeesEstimateForSKU.v0',
  method:'POST',
  path:'/products/fees/v0/listings/{sku}/feesEstimate',
  risk:'read',
  defaultRatePerSecond:1,
  defaultBurst:2
};
export const ASIN:OperationDescriptor={
  id:'fees.getMyFeesEstimateForASIN.v0',
  method:'POST',
  path:'/products/fees/v0/items/{asin}/feesEstimate',
  risk:'read',
  defaultRatePerSecond:1,
  defaultBurst:2
};
export const BATCH:OperationDescriptor={
  id:'fees.getMyFeesEstimate.v0',
  method:'POST',
  path:'/products/fees/v0/feesEstimate',
  risk:'read',
  defaultRatePerSecond:0.5,
  defaultBurst:1
};

function feeMarketplaceIds(body:unknown):string[] {
  const out:string[]=[];

  const collect=(value:unknown):void=>{
    if(!value||typeof value!=='object'||Array.isArray(value))return;
    const record=value as Record<string,unknown>;
    const request=record.FeesEstimateRequest;
    if(request&&typeof request==='object'&&!Array.isArray(request)){
      const marketplaceId=(request as Record<string,unknown>).MarketplaceId;
      if(typeof marketplaceId==='string')out.push(marketplaceId);
    }
  };

  if(Array.isArray(body)){
    body.forEach(collect);
  }else{
    collect(body);
  }

  return out;
}

function assertFeeMarketplaceScope(
  marketplaceId:string,
  body:unknown
):void {
  const mismatched=feeMarketplaceIds(body)
    .find(value=>value!==marketplaceId);
  if(mismatched){
    throw new Error(
      'Product Fees body MarketplaceId does not match authenticated tool marketplace scope'
    );
  }
}

export class ProductFeesService {
  constructor(private readonly client:AmazonClient) {}

  forSku(marketplaceId:string,sku:string,body:unknown) {
    assertFeeMarketplaceScope(marketplaceId,body);
    return this.client.request(
      {...SKU,path:SKU.path.replace('{sku}',encodeURIComponent(sku))},
      marketplaceId,
      {body}
    );
  }

  forAsin(marketplaceId:string,asin:string,body:unknown) {
    assertFeeMarketplaceScope(marketplaceId,body);
    return this.client.request(
      {...ASIN,path:ASIN.path.replace('{asin}',encodeURIComponent(asin))},
      marketplaceId,
      {body}
    );
  }

  batch(marketplaceId:string,body:unknown) {
    assertFeeMarketplaceScope(marketplaceId,body);
    return this.client.request(BATCH,marketplaceId,{body});
  }
}
