import type { AmazonClient } from '../core/amazon-client.js';
import type { OperationDescriptor } from '../core/types.js';
import { assertExecutionAllowed } from '../core/policy.js';

const SLOTS:OperationDescriptor={id:'easyShip.listHandoverSlots.2022-03-23',method:'POST',path:'/easyShip/2022-03-23/timeSlot',risk:'read',defaultRatePerSecond:1,defaultBurst:5};
const GET:OperationDescriptor={id:'easyShip.getScheduledPackage.2022-03-23',method:'GET',path:'/easyShip/2022-03-23/package',risk:'read',defaultRatePerSecond:1,defaultBurst:5};
const CREATE:OperationDescriptor={id:'easyShip.createScheduledPackage.2022-03-23',method:'POST',path:'/easyShip/2022-03-23/package',risk:'high-risk-write',defaultRatePerSecond:1,defaultBurst:5};
const UPDATE:OperationDescriptor={id:'easyShip.updateScheduledPackages.2022-03-23',method:'PATCH',path:'/easyShip/2022-03-23/package',risk:'high-risk-write',defaultRatePerSecond:1,defaultBurst:5};
const BULK:OperationDescriptor={id:'easyShip.createScheduledPackageBulk.2022-03-23',method:'POST',path:'/easyShip/2022-03-23/packages/bulk',risk:'high-risk-write',defaultRatePerSecond:1,defaultBurst:5};

export class EasyShipService {
  constructor(private readonly client:AmazonClient) {}

  listHandoverSlots(marketplaceId:string,body:unknown) {
    return this.client.request(SLOTS,marketplaceId,{body});
  }

  getScheduledPackage(marketplaceId:string,query:Record<string,string|number|boolean|undefined>) {
    return this.client.request(GET,marketplaceId,{query});
  }

  createScheduledPackage(marketplaceId:string,body:unknown,approved=false) {
    assertExecutionAllowed({risk:'high-risk-write',approved});
    return this.client.request(CREATE,marketplaceId,{body});
  }

  updateScheduledPackages(marketplaceId:string,body:unknown,approved=false) {
    assertExecutionAllowed({risk:'high-risk-write',approved});
    return this.client.request(UPDATE,marketplaceId,{body});
  }

  createScheduledPackageBulk(marketplaceId:string,body:unknown,approved=false) {
    assertExecutionAllowed({risk:'high-risk-write',approved});
    return this.client.request(BULK,marketplaceId,{body});
  }
}
