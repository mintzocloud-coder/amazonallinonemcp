import type { AmazonClient } from '../core/amazon-client.js';
import type { OperationDescriptor } from '../core/types.js';
import { assertExecutionAllowed } from '../core/policy.js';

const op=(id:string,method:OperationDescriptor['method'],path:string,risk:OperationDescriptor['risk']='read'):OperationDescriptor=>({
  id:`aplus.${id}.2020-11-01`,method,path,risk,defaultRatePerSecond:10,defaultBurst:10
});
const SEARCH=op('searchContentDocuments','GET','/aplus/2020-11-01/contentDocuments');
const CREATE=op('createContentDocument','POST','/aplus/2020-11-01/contentDocuments','reversible-write');
const GET=op('getContentDocument','GET','/aplus/2020-11-01/contentDocuments/{key}');
const UPDATE=op('updateContentDocument','POST','/aplus/2020-11-01/contentDocuments/{key}','reversible-write');
const RELATIONS=op('postContentDocumentAsinRelations','POST','/aplus/2020-11-01/contentDocuments/{key}/asins','reversible-write');
const APPROVE=op('postContentDocumentApprovalSubmission','POST','/aplus/2020-11-01/contentDocuments/{key}/approvalSubmissions','high-risk-write');

export class AplusService {
  constructor(private readonly client:AmazonClient) {}
  search(marketplaceId:string,pageToken?:string) {
    return this.client.request(SEARCH,marketplaceId,{query:{marketplaceId,pageToken}});
  }
  get(marketplaceId:string,key:string,includedDataSet='CONTENTS,METADATA') {
    return this.client.request(
      {...GET,path:GET.path.replace('{key}',encodeURIComponent(key))},
      marketplaceId,{query:{marketplaceId,includedDataSet}}
    );
  }
  create(marketplaceId:string,body:unknown,approved=false) {
    assertExecutionAllowed({risk:'reversible-write',approved});
    return this.client.request(CREATE,marketplaceId,{query:{marketplaceId},body});
  }
  update(marketplaceId:string,key:string,body:unknown,approved=false) {
    assertExecutionAllowed({risk:'reversible-write',approved});
    return this.client.request({...UPDATE,path:UPDATE.path.replace('{key}',encodeURIComponent(key))},marketplaceId,{query:{marketplaceId},body});
  }
  setAsins(marketplaceId:string,key:string,asinSet:string[],approved=false) {
    assertExecutionAllowed({risk:'reversible-write',approved});
    return this.client.request({...RELATIONS,path:RELATIONS.path.replace('{key}',encodeURIComponent(key))},marketplaceId,{query:{marketplaceId},body:{asinSet}});
  }
  submitApproval(marketplaceId:string,key:string,approved=false) {
    assertExecutionAllowed({risk:'high-risk-write',approved});
    return this.client.request({...APPROVE,path:APPROVE.path.replace('{key}',encodeURIComponent(key))},marketplaceId,{query:{marketplaceId},body:{}});
  }
}
