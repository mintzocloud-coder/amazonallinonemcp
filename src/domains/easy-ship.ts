import type { AmazonClient } from '../core/amazon-client.js';
import type { OperationDescriptor } from '../core/types.js';
import { assertExecutionAllowed } from '../core/policy.js';

const CREATE:OperationDescriptor={id:'easyShip.createScheduledPackage.2022-03-23',method:'POST',path:'/easyShip/2022-03-23/package',risk:'high-risk-write',defaultRatePerSecond:1,defaultBurst:5};

export class EasyShipService {
  constructor(private readonly client:AmazonClient) {}
  createScheduledPackage(marketplaceId:string,body:unknown,approved=false) {
    assertExecutionAllowed({risk:'high-risk-write',approved});
    return this.client.request(CREATE,marketplaceId,{body});
  }
}
