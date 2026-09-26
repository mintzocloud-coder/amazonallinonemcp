import type { AmazonClient } from '../core/amazon-client.js';
import type { OperationDescriptor } from '../core/types.js';

const CREATE:OperationDescriptor={
  id:'tokens.createRestrictedDataToken.2021-03-01',
  method:'POST',
  path:'/tokens/2021-03-01/restrictedDataToken',
  risk:'read',
  defaultRatePerSecond:1,
  defaultBurst:10
};

export interface RestrictedResource {
  method:'GET'|'POST'|'PUT'|'DELETE';
  path:string;
  dataElements?:string[];
}

export interface RestrictedTokenResult {
  restrictedDataToken:string;
  expiresIn:number;
}

export class RestrictedDataTokenBroker {
  constructor(private readonly client:AmazonClient) {}

  async create(
    marketplaceId:string,
    restrictedResources:RestrictedResource[],
    targetApplication?:string
  ):Promise<RestrictedTokenResult> {
    if(restrictedResources.length<1||restrictedResources.length>50) {
      throw new Error('restrictedResources must contain 1 to 50 entries');
    }
    return this.client.request<RestrictedTokenResult>(CREATE,marketplaceId,{
      body:{targetApplication,restrictedResources}
    });
  }
}
