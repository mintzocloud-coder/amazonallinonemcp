import type { AmazonClient } from '../core/amazon-client.js';
import type { OperationDescriptor } from '../core/types.js';
import { assertExecutionAllowed } from '../core/policy.js';

const op=(id:string,method:OperationDescriptor['method'],path:string,risk:OperationDescriptor['risk']='read'):OperationDescriptor=>({
  id:`supplySources.${id}.2020-07-01`,method,path,risk,defaultRatePerSecond:1,defaultBurst:5
});
const LIST=op('getSupplySources','GET','/supplySources/2020-07-01/supplySources');
const GET=op('getSupplySource','GET','/supplySources/2020-07-01/supplySources/{id}');
const CREATE=op('createSupplySource','POST','/supplySources/2020-07-01/supplySources','high-risk-write');
const UPDATE=op('updateSupplySource','PUT','/supplySources/2020-07-01/supplySources/{id}','high-risk-write');
const STATUS=op('updateSupplySourceStatus','PUT','/supplySources/2020-07-01/supplySources/{id}/status','high-risk-write');

export class SupplySourcesService {
  constructor(private readonly client:AmazonClient) {}
  list(marketplaceId:string,nextPageToken?:string,pageSize=20) {
    return this.client.request(LIST,marketplaceId,{query:{nextPageToken,pageSize}});
  }
  get(marketplaceId:string,id:string) {
    return this.client.request({...GET,path:GET.path.replace('{id}',encodeURIComponent(id))},marketplaceId);
  }
  create(marketplaceId:string,body:unknown,approved=false) {
    assertExecutionAllowed({risk:'high-risk-write',approved});
    return this.client.request(CREATE,marketplaceId,{body});
  }
  update(marketplaceId:string,id:string,body:unknown,approved=false) {
    assertExecutionAllowed({risk:'high-risk-write',approved});
    return this.client.request({...UPDATE,path:UPDATE.path.replace('{id}',encodeURIComponent(id))},marketplaceId,{body});
  }
  updateStatus(marketplaceId:string,id:string,status:'Active'|'Inactive',approved=false) {
    assertExecutionAllowed({risk:'high-risk-write',approved});
    return this.client.request({...STATUS,path:STATUS.path.replace('{id}',encodeURIComponent(id))},marketplaceId,{body:{status}});
  }
}
