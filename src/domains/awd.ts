import type { AmazonClient } from '../core/amazon-client.js';
import type { OperationDescriptor } from '../core/types.js';

const INVENTORY:OperationDescriptor={
  id:'awd.listInventory.2024-05-09',method:'GET',path:'/awd/2024-05-09/inventory',
  risk:'read',defaultRatePerSecond:2,defaultBurst:2
};
const SHIPMENTS:OperationDescriptor={
  id:'awd.listInboundShipments.2024-05-09',method:'GET',path:'/awd/2024-05-09/inboundShipments',
  risk:'read',defaultRatePerSecond:1,defaultBurst:1
};

export class AwdService {
  constructor(private readonly client:AmazonClient) {}
  listInventory(marketplaceId:string,input:{sku?:string;sortOrder?:'ASCENDING'|'DESCENDING';details?:'SHOW'|'HIDE';nextToken?:string;maxResults?:number}={}) {
    return this.client.request(INVENTORY,marketplaceId,{query:input});
  }
  listInboundShipments(marketplaceId:string,input:Record<string,string|number|boolean|undefined>={}) {
    return this.client.request(SHIPMENTS,marketplaceId,{query:input});
  }
}
