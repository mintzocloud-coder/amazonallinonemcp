import type { AmazonClient } from '../core/amazon-client.js';
import type { OperationDescriptor } from '../core/types.js';
import { assertExecutionAllowed } from '../core/policy.js';
import { deepSubsetMismatches, verificationEvidence } from '../core/verification.js';

const op=(id:string,method:OperationDescriptor['method'],path:string,risk:OperationDescriptor['risk']='read'):OperationDescriptor=>({
  id:`supplySources.${id}.2020-07-01`,method,path,risk,defaultRatePerSecond:1,defaultBurst:5
});
export const LIST=op('getSupplySources','GET','/supplySources/2020-07-01/supplySources');
export const GET=op('getSupplySource','GET','/supplySources/2020-07-01/supplySources/{id}');
export const CREATE=op('createSupplySource','POST','/supplySources/2020-07-01/supplySources','high-risk-write');
export const UPDATE=op('updateSupplySource','PUT','/supplySources/2020-07-01/supplySources/{id}','high-risk-write');
export const STATUS=op('updateSupplySourceStatus','PUT','/supplySources/2020-07-01/supplySources/{id}/status','high-risk-write');
export const ARCHIVE=op('archiveSupplySource','DELETE','/supplySources/2020-07-01/supplySources/{id}','high-risk-write');

export class SupplySourcesService {
  constructor(private readonly client:AmazonClient) {}
  list(marketplaceId:string,nextPageToken?:string,pageSize=20) {
    return this.client.request(LIST,marketplaceId,{query:{nextPageToken,pageSize}});
  }
  get(marketplaceId:string,id:string) {
    return this.client.request({...GET,path:GET.path.replace('{id}',encodeURIComponent(id))},marketplaceId);
  }
  async create(marketplaceId:string,body:unknown,approved=false) {
    assertExecutionAllowed({risk:'high-risk-write',approved});
    const result=await this.client.request<{
      supplySourceId:string;
      supplySourceCode:string;
    }>(CREATE,marketplaceId,{body});

    if(!result.supplySourceId){
      throw new Error('Create Supply Source returned no supplySourceId');
    }

    const readBack=await this.get(marketplaceId,result.supplySourceId) as Record<string,unknown>;
    const mismatches=[
      ...deepSubsetMismatches(readBack.supplySourceId,result.supplySourceId,'$.supplySourceId'),
      ...deepSubsetMismatches(readBack.supplySourceCode,result.supplySourceCode,'$.supplySourceCode')
    ];

    return {
      result,
      ...verificationEvidence(readBack,mismatches)
    };
  }

  async update(marketplaceId:string,id:string,body:unknown,approved=false) {
    assertExecutionAllowed({risk:'high-risk-write',approved});
    const result=await this.client.request(
      {...UPDATE,path:UPDATE.path.replace('{id}',encodeURIComponent(id))},
      marketplaceId,
      {body}
    );
    const readBack=await this.get(marketplaceId,id);
    const mismatches=deepSubsetMismatches(readBack,body);
    return {
      result,
      ...verificationEvidence(readBack,mismatches)
    };
  }

  async updateStatus(
    marketplaceId:string,
    id:string,
    status:'Active'|'Inactive',
    approved=false
  ) {
    assertExecutionAllowed({risk:'high-risk-write',approved});
    const result=await this.client.request(
      {...STATUS,path:STATUS.path.replace('{id}',encodeURIComponent(id))},
      marketplaceId,
      {body:{status}}
    );
    const readBack=await this.get(marketplaceId,id) as Record<string,unknown>;
    const mismatches=deepSubsetMismatches(readBack.status,status,'$.status');
    return {
      result,
      ...verificationEvidence(readBack,mismatches)
    };
  }

  async archive(
    marketplaceId:string,
    id:string,
    approved=false
  ) {
    assertExecutionAllowed({risk:'high-risk-write',approved});
    const result=await this.client.request(
      {...ARCHIVE,path:ARCHIVE.path.replace('{id}',encodeURIComponent(id))},
      marketplaceId
    );

    // Archival is irreversible and Amazon exposes no "archived" read state
    // to confirm the postcondition, so verification stays pending after a
    // successful DELETE.
    return {
      result,
      verified:false,
      verificationStatus:'pending' as const,
      readBack:result,
      mismatches:[
        'Supply Source archival is irreversible; verify by listing supply sources and confirming the archived ID no longer appears'
      ]
    };
  }
}
