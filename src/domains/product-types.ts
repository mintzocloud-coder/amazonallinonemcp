import type { AmazonClient } from '../core/amazon-client.js';
import type { OperationDescriptor } from '../core/types.js';

export const SEARCH: OperationDescriptor = {
  id:'definitions.searchDefinitionsProductTypes', method:'GET', path:'/definitions/2020-09-01/productTypes',
  risk:'read', defaultRatePerSecond:5, defaultBurst:10
};
export const GET: OperationDescriptor = {
  id:'definitions.getDefinitionsProductType', method:'GET', path:'/definitions/2020-09-01/productTypes/{productType}',
  risk:'read', defaultRatePerSecond:5, defaultBurst:10
};

export class ProductTypesService {
  constructor(private readonly client: AmazonClient, private readonly sellerId: string) {}
  search(marketplaceId: string, input: { keywords?: string; itemName?: string }) {
    return this.client.request(SEARCH, marketplaceId, { query:{
      marketplaceIds:marketplaceId, keywords:input.keywords, itemName:input.itemName
    }});
  }
  get(marketplaceId: string, productType: string, useCase: 'CREATE'|'UPDATE'|'REPLACE'='UPDATE') {
    const op={...GET,path:GET.path.replace('{productType}',encodeURIComponent(productType))};
    return this.client.request(op, marketplaceId, { query:{
      marketplaceIds:marketplaceId, sellerId:this.sellerId, requirements:'LISTING',
      requirementsEnforced:'ENFORCED', useCase
    }});
  }
}
