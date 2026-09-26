import type { AmazonClient } from '../core/amazon-client.js';
import type { OperationDescriptor, RiskLevel } from '../core/types.js';
import { assertExecutionAllowed } from '../core/policy.js';
import { deepSubsetMismatches, verificationEvidence } from '../core/verification.js';

const op=(id:string,method:OperationDescriptor['method'],path:string,risk:RiskLevel='read'):OperationDescriptor=>({
  id:`externalFulfillment.${id}`,method,path,risk,defaultRatePerSecond:1,defaultBurst:5
});
const OPS={
  shipments:op('getShipments.2024-09-11','GET','/externalFulfillment/2024-09-11/shipments'),
  shipment:op('getShipment.2024-09-11','GET','/externalFulfillment/2024-09-11/shipments/{shipmentId}'),
  process:op('processShipment.2024-09-11','POST','/externalFulfillment/2024-09-11/shipments/{shipmentId}','high-risk-write'),
  packages:op('createPackages.2024-09-11','POST','/externalFulfillment/2024-09-11/shipments/{shipmentId}/packages','high-risk-write'),
  updatePackage:op('updatePackage.2024-09-11','PUT','/externalFulfillment/2024-09-11/shipments/{shipmentId}/packages/{packageId}','high-risk-write'),
  packageStatus:op('updatePackageStatus.2024-09-11','PATCH','/externalFulfillment/2024-09-11/shipments/{shipmentId}/packages/{packageId}','high-risk-write'),
  shippingOptions:op('retrieveShippingOptions.2024-09-11','GET','/externalFulfillment/2024-09-11/shipments/{shipmentId}/shippingOptions'),
  invoice:op('generateInvoice.2024-09-11','POST','/externalFulfillment/2024-09-11/shipments/{shipmentId}/invoice','high-risk-write'),
  inventory:op('batchInventory.2024-09-11','POST','/externalFulfillment/inventory/2024-09-11/inventories'),
  returns:op('listReturns.2024-09-11','GET','/externalFulfillment/2024-09-11/returns'),
  return:op('getReturn.2024-09-11','GET','/externalFulfillment/2024-09-11/returns/{returnId}')
} as const;

function bind(path:string,ids:Record<string,string>):string {
  let out=path;
  for(const [key,value] of Object.entries(ids))out=out.replace(`{${key}}`,encodeURIComponent(value));
  return out;
}

export class ExternalFulfillmentService {
  constructor(private readonly client:AmazonClient) {}

  listShipments(marketplaceId:string,query:Record<string,string|number|boolean|undefined>={}) {
    return this.client.request(OPS.shipments,marketplaceId,{query});
  }

  getShipment(marketplaceId:string,shipmentId:string) {
    return this.client.request({...OPS.shipment,path:bind(OPS.shipment.path,{shipmentId})},marketplaceId);
  }

  processShipment(marketplaceId:string,shipmentId:string,body:unknown,approved=false) {
    assertExecutionAllowed({risk:'high-risk-write',approved});
    return this.client.request({...OPS.process,path:bind(OPS.process.path,{shipmentId})},marketplaceId,{body});
  }

  async createPackages(
    marketplaceId:string,
    shipmentId:string,
    body:unknown,
    approved=false
  ) {
    assertExecutionAllowed({risk:'high-risk-write',approved});
    const result=await this.client.request(
      {...OPS.packages,path:bind(OPS.packages.path,{shipmentId})},
      marketplaceId,
      {body}
    );

    const readBack=await this.getShipment(
      marketplaceId,
      shipmentId
    ) as Record<string,unknown>;

    const actualPackages=Array.isArray(readBack.packages)
      ? readBack.packages
      : [];

    const requested=
      body&&typeof body==='object'&&
      Array.isArray((body as Record<string,unknown>).packages)
        ? (body as Record<string,unknown>).packages as unknown[]
        : [];

    const mismatches:string[]=[];
    for(const expected of requested){
      if(!expected||typeof expected!=='object')continue;
      const expectedRecord=expected as Record<string,unknown>;
      const id=expectedRecord.id;
      const actual=actualPackages.find(item=>
        Boolean(item)&&typeof item==='object'&&
        (item as Record<string,unknown>).id===id
      );
      if(!actual){
        mismatches.push('$.packages: missing package '+JSON.stringify(id));
        continue;
      }
      mismatches.push(
        ...deepSubsetMismatches(
          actual,
          expectedRecord,
          '$.packages['+JSON.stringify(id)+']'
        )
      );
    }

    return {
      result,
      ...verificationEvidence(readBack,mismatches)
    };
  }

  async updatePackage(
    marketplaceId:string,
    shipmentId:string,
    packageId:string,
    body:unknown,
    approved=false
  ) {
    assertExecutionAllowed({risk:'high-risk-write',approved});
    const result=await this.client.request(
      {...OPS.updatePackage,path:bind(OPS.updatePackage.path,{shipmentId,packageId})},
      marketplaceId,
      {body}
    );

    const readBack=await this.getShipment(
      marketplaceId,
      shipmentId
    ) as Record<string,unknown>;

    const actualPackages=Array.isArray(readBack.packages)
      ? readBack.packages
      : [];

    const actual=actualPackages.find(item=>
      Boolean(item)&&typeof item==='object'&&
      (item as Record<string,unknown>).id===packageId
    );

    const mismatches=actual
      ? deepSubsetMismatches(
          actual,
          body,
          '$.packages['+JSON.stringify(packageId)+']'
        )
      : ['$.packages: missing package '+packageId];

    return {
      result,
      ...verificationEvidence(readBack,mismatches)
    };
  }

  async updatePackageStatus(
    marketplaceId:string,
    shipmentId:string,
    packageId:string,
    body:unknown,
    approved=false
  ) {
    assertExecutionAllowed({risk:'high-risk-write',approved});
    const result=await this.client.request(
      {...OPS.packageStatus,path:bind(OPS.packageStatus.path,{shipmentId,packageId})},
      marketplaceId,
      {body}
    );

    const readBack=await this.getShipment(
      marketplaceId,
      shipmentId
    ) as Record<string,unknown>;

    const actualPackages=Array.isArray(readBack.packages)
      ? readBack.packages
      : [];

    const actual=actualPackages.find(item=>
      Boolean(item)&&typeof item==='object'&&
      (item as Record<string,unknown>).id===packageId
    );

    const mismatches=actual
      ? deepSubsetMismatches(
          actual,
          body,
          '$.packages['+JSON.stringify(packageId)+']'
        )
      : ['$.packages: missing package '+packageId];

    return {
      result,
      ...verificationEvidence(readBack,mismatches)
    };
  }

  retrieveShippingOptions(marketplaceId:string,shipmentId:string,query:Record<string,string|number|boolean|undefined>={}) {
    return this.client.request(
      {...OPS.shippingOptions,path:bind(OPS.shippingOptions.path,{shipmentId})},
      marketplaceId,{query}
    );
  }

  async generateInvoice(
    marketplaceId:string,
    shipmentId:string,
    body:unknown,
    approved=false
  ) {
    assertExecutionAllowed({risk:'high-risk-write',approved});
    const result=await this.client.request<{
      document?:unknown;
    }>(
      {...OPS.invoice,path:bind(OPS.invoice.path,{shipmentId})},
      marketplaceId,
      {body}
    );

    const readBack=await this.getShipment(
      marketplaceId,
      shipmentId
    ) as Record<string,unknown>;

    const mismatches:string[]=[];
    if(result.document===undefined){
      mismatches.push('$.result.document: invoice response contained no document');
    }
    if(
      readBack.invoiceInfo===undefined &&
      readBack.status!=='INVOICE_GENERATED'
    ){
      mismatches.push(
        '$.invoiceInfo/status: invoice not yet visible on shipment read-back'
      );
    }

    return {
      result,
      ...verificationEvidence(readBack,mismatches)
    };
  }

  batchInventory(marketplaceId:string,body:unknown) {
    return this.client.request(OPS.inventory,marketplaceId,{body});
  }

  listReturns(marketplaceId:string,query:Record<string,string|number|boolean|undefined>={}) {
    return this.client.request(OPS.returns,marketplaceId,{query});
  }

  getReturn(marketplaceId:string,returnId:string) {
    return this.client.request({...OPS.return,path:bind(OPS.return.path,{returnId})},marketplaceId);
  }
}
