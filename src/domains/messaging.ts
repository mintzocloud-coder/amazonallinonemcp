import type { AmazonClient } from '../core/amazon-client.js';
import type { OperationDescriptor } from '../core/types.js';
import { assertExecutionAllowed } from '../core/policy.js';

const ACTIONS:OperationDescriptor={
  id:'messaging.getMessagingActionsForOrder.v1',
  method:'GET',
  path:'/messaging/v1/orders/{amazonOrderId}',
  risk:'read',
  defaultRatePerSecond:1,
  defaultBurst:5
};

export class MessagingService {
  constructor(private readonly client:AmazonClient) {}

  getActionsForOrder(marketplaceId:string,amazonOrderId:string) {
    return this.client.request(
      {...ACTIONS,path:ACTIONS.path.replace('{amazonOrderId}',encodeURIComponent(amazonOrderId))},
      marketplaceId,{query:{marketplaceIds:marketplaceId}}
    );
  }

  async sendAllowedAction(
    marketplaceId:string,
    actionHref:string,
    body:unknown,
    approved=false
  ) {
    assertExecutionAllowed({risk:'high-risk-write',approved});
    const parsed=new URL(actionHref,'https://sellingpartnerapi-na.amazon.com');
    if(!parsed.pathname.startsWith('/messaging/v1/orders/')) {
      throw new Error('Refusing messaging path outside Messaging API');
    }
    const operation:OperationDescriptor={
      id:'messaging.executeAllowedAction.v1',
      method:'POST',
      path:parsed.pathname,
      risk:'high-risk-write',
      defaultRatePerSecond:1,
      defaultBurst:5
    };
    const query:Record<string,string>={};
    parsed.searchParams.forEach((v,k)=>{query[k]=v;});
    if(!query.marketplaceIds) query.marketplaceIds=marketplaceId;
    return this.client.request(operation,marketplaceId,{query,body});
  }
}
