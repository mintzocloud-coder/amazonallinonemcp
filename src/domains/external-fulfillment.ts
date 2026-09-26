import type { AmazonClient } from '../core/amazon-client.js';
import type { OperationDescriptor } from '../core/types.js';
import { assertExecutionAllowed } from '../core/policy.js';

const GET_SHIPMENT:OperationDescriptor={id:'externalFulfillment.getShipment.2024-09-11',method:'GET',path:'/externalFulfillment/2024-09-11/shipments/{shipmentId}',risk:'read',defaultRatePerSecond:1,defaultBurst:5};
const LABELS:OperationDescriptor={id:'externalFulfillment.generateShipLabels.2024-09-11',method:'PUT',path:'/externalFulfillment/2024-09-11/shipments/{shipmentId}/shipLabels',risk:'high-risk-write',defaultRatePerSecond:1,defaultBurst:5};

export class ExternalFulfillmentService {
  constructor(private readonly client:AmazonClient) {}
  getShipment(marketplaceId:string,shipmentId:string) {
    return this.client.request({...GET_SHIPMENT,path:GET_SHIPMENT.path.replace('{shipmentId}',encodeURIComponent(shipmentId))},marketplaceId);
  }
  generateShipLabels(marketplaceId:string,shipmentId:string,input:{operation:'GENERATE'|'REGENERATE';body:unknown;approved?:boolean}) {
    assertExecutionAllowed({risk:'high-risk-write',approved:input.approved});
    const path=LABELS.path.replace('{shipmentId}',encodeURIComponent(shipmentId));
    return this.client.request({...LABELS,path},marketplaceId,{query:{operation:input.operation},body:input.body});
  }
}
