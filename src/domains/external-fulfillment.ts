import type { AmazonClient } from '../core/amazon-client.js';
import type { OperationDescriptor, RiskLevel } from '../core/types.js';
import { assertExecutionAllowed } from '../core/policy.js';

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

  createPackages(marketplaceId:string,shipmentId:string,body:unknown,approved=false) {
    assertExecutionAllowed({risk:'high-risk-write',approved});
    return this.client.request({...OPS.packages,path:bind(OPS.packages.path,{shipmentId})},marketplaceId,{body});
  }

  updatePackage(marketplaceId:string,shipmentId:string,packageId:string,body:unknown,approved=false) {
    assertExecutionAllowed({risk:'high-risk-write',approved});
    return this.client.request(
      {...OPS.updatePackage,path:bind(OPS.updatePackage.path,{shipmentId,packageId})},
      marketplaceId,{body}
    );
  }

  updatePackageStatus(marketplaceId:string,shipmentId:string,packageId:string,body:unknown,approved=false) {
    assertExecutionAllowed({risk:'high-risk-write',approved});
    return this.client.request(
      {...OPS.packageStatus,path:bind(OPS.packageStatus.path,{shipmentId,packageId})},
      marketplaceId,{body}
    );
  }

  retrieveShippingOptions(marketplaceId:string,shipmentId:string,query:Record<string,string|number|boolean|undefined>={}) {
    return this.client.request(
      {...OPS.shippingOptions,path:bind(OPS.shippingOptions.path,{shipmentId})},
      marketplaceId,{query}
    );
  }

  generateInvoice(marketplaceId:string,shipmentId:string,body:unknown,approved=false) {
    assertExecutionAllowed({risk:'high-risk-write',approved});
    return this.client.request({...OPS.invoice,path:bind(OPS.invoice.path,{shipmentId})},marketplaceId,{body});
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
