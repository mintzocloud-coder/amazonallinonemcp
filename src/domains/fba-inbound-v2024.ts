import type { AmazonClient } from '../core/amazon-client.js';
import type { OperationDescriptor } from '../core/types.js';
import { assertExecutionAllowed } from '../core/policy.js';

const op=(id:string,method:OperationDescriptor['method'],path:string,risk:OperationDescriptor['risk']='read'):OperationDescriptor=>({
  id:`fbaInbound.${id}.2024-03-20`,method,path,risk,defaultRatePerSecond:5,defaultBurst:10
});

const LIST=op('listInboundPlans','GET','/inbound/fba/2024-03-20/inboundPlans');
const GET=op('getInboundPlan','GET','/inbound/fba/2024-03-20/inboundPlans/{inboundPlanId}');
const CREATE=op('createInboundPlan','POST','/inbound/fba/2024-03-20/inboundPlans','high-risk-write');
const CANCEL=op('cancelInboundPlan','PUT','/inbound/fba/2024-03-20/inboundPlans/{inboundPlanId}/cancellation','high-risk-write');
const ITEMS=op('listInboundPlanItems','GET','/inbound/fba/2024-03-20/inboundPlans/{inboundPlanId}/items');
const SHIPMENTS=op('listInboundPlanShipments','GET','/inbound/fba/2024-03-20/inboundPlans/{inboundPlanId}/shipments');
const OPERATION=op('getInboundOperationStatus','GET','/inbound/fba/2024-03-20/operations/{operationId}');

export class FbaInboundV2024 {
  constructor(private readonly client: AmazonClient) {}
  list(marketplaceId:string,pageSize=20,paginationToken?:string) {
    return this.client.request(LIST,marketplaceId,{query:{pageSize,paginationToken}});
  }
  get(marketplaceId:string,id:string) {
    return this.client.request({...GET,path:GET.path.replace('{inboundPlanId}',encodeURIComponent(id))},marketplaceId);
  }
  create(marketplaceId:string,body:unknown,approved=false) {
    assertExecutionAllowed({risk:'high-risk-write',approved});
    return this.client.request(CREATE,marketplaceId,{body});
  }
  cancel(marketplaceId:string,id:string,approved=false) {
    assertExecutionAllowed({risk:'high-risk-write',approved});
    return this.client.request({...CANCEL,path:CANCEL.path.replace('{inboundPlanId}',encodeURIComponent(id))},marketplaceId,{body:{}});
  }
  items(marketplaceId:string,id:string,paginationToken?:string) {
    return this.client.request({...ITEMS,path:ITEMS.path.replace('{inboundPlanId}',encodeURIComponent(id))},marketplaceId,{query:{paginationToken}});
  }
  shipments(marketplaceId:string,id:string,paginationToken?:string) {
    return this.client.request({...SHIPMENTS,path:SHIPMENTS.path.replace('{inboundPlanId}',encodeURIComponent(id))},marketplaceId,{query:{paginationToken}});
  }
  operation(marketplaceId:string,id:string) {
    return this.client.request({...OPERATION,path:OPERATION.path.replace('{operationId}',encodeURIComponent(id))},marketplaceId);
  }
}
