import type { AmazonClient } from '../core/amazon-client.js';
import type { OperationDescriptor } from '../core/types.js';
import { assertExecutionAllowed } from '../core/policy.js';

export const ACTIONS:OperationDescriptor={
  id:'solicitations.getSolicitationActionsForOrder.v1',
  method:'GET',
  path:'/solicitations/v1/orders/{amazonOrderId}',
  risk:'read',
  defaultRatePerSecond:1,
  defaultBurst:5
};

export class SolicitationsService {
  constructor(private readonly client:AmazonClient) {}

  getActionsForOrder(marketplaceId:string,amazonOrderId:string) {
    return this.client.request(
      {...ACTIONS,path:ACTIONS.path.replace('{amazonOrderId}',encodeURIComponent(amazonOrderId))},
      marketplaceId,
      {query:{marketplaceIds:marketplaceId}}
    );
  }

  sendAllowedAction(
    marketplaceId:string,
    actionHref:string,
    approved=false
  ) {
    assertExecutionAllowed({risk:'high-risk-write',approved});
    const parsed=new URL(actionHref,'https://sellingpartnerapi-na.amazon.com');
    if(!parsed.pathname.startsWith('/solicitations/v1/orders/')) {
      throw new Error('Refusing solicitation path outside Solicitations API');
    }
    const query:Record<string,string>={};
    parsed.searchParams.forEach((value,key)=>{query[key]=value;});
    if(!query.marketplaceIds) query.marketplaceIds=marketplaceId;
    const operation:OperationDescriptor={
      id:'solicitations.executeAllowedAction.v1',
      method:'POST',
      path:parsed.pathname,
      risk:'high-risk-write',
      defaultRatePerSecond:1,
      defaultBurst:5
    };
    return this.client.request(operation,marketplaceId,{query,body:{}});
  }
}
