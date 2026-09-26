import type { AmazonClient } from '../core/amazon-client.js';
import type { OperationDescriptor } from '../core/types.js';
import { assertExecutionAllowed } from '../core/policy.js';
import {
  validateAttachmentMessagingBody,
  validateGenericMessagingBody
} from './messaging-contracts.js';

export const ACTIONS:OperationDescriptor={
  id:'messaging.getMessagingActionsForOrder.v1',
  method:'GET',
  path:'/messaging/v1/orders/{amazonOrderId}',
  risk:'read',
  defaultRatePerSecond:1,
  defaultBurst:5
};

export const ORDER_ATTRIBUTES:OperationDescriptor={
  id:'messaging.getMessagingOrderAttributes.v1',
  method:'GET',
  path:'/messaging/v1/orders/{amazonOrderId}/attributes',
  risk:'read',
  defaultRatePerSecond:1,
  defaultBurst:5
};

function collectHrefs(
  value:unknown,
  out=new Set<string>()
):Set<string> {
  if(Array.isArray(value)){
    for(const item of value)collectHrefs(item,out);
    return out;
  }

  if(!value||typeof value!=='object')return out;

  for(const [key,item] of Object.entries(
    value as Record<string,unknown>
  )){
    if(key==='href'&&typeof item==='string'){
      out.add(item);
      continue;
    }
    collectHrefs(item,out);
  }

  return out;
}

function normalizePath(href:string):string {
  return new URL(
    href,
    'https://sellingpartnerapi-na.amazon.com'
  ).pathname;
}

function parseActionPath(pathname:string):{
  amazonOrderId:string;
  actionName:string;
} {
  const match=pathname.match(
    /^\/messaging\/v1\/orders\/([^/]+)\/messages\/([^/]+)$/
  );

  if(!match){
    throw new Error(
      'Refusing messaging path outside an order message action'
    );
  }

  return {
    amazonOrderId:decodeURIComponent(match[1]),
    actionName:decodeURIComponent(match[2])
  };
}

export class MessagingService {
  constructor(private readonly client:AmazonClient) {}

  getActionsForOrder(
    marketplaceId:string,
    amazonOrderId:string
  ) {
    return this.client.request(
      {
        ...ACTIONS,
        path:ACTIONS.path.replace(
          '{amazonOrderId}',
          encodeURIComponent(amazonOrderId)
        )
      },
      marketplaceId,
      {
        query:{
          marketplaceIds:marketplaceId
        }
      }
    );
  }

  getOrderAttributes(
    marketplaceId:string,
    amazonOrderId:string
  ) {
    return this.client.request(
      {
        ...ORDER_ATTRIBUTES,
        path:ORDER_ATTRIBUTES.path.replace(
          '{amazonOrderId}',
          encodeURIComponent(amazonOrderId)
        )
      },
      marketplaceId,
      {
        query:{
          marketplaceIds:marketplaceId
        }
      }
    );
  }

  async sendAllowedAction(
    marketplaceId:string,
    actionHref:string,
    body:unknown,
    approved=false
  ) {
    const parsed=new URL(
      actionHref,
      'https://sellingpartnerapi-na.amazon.com'
    );
    const {actionName}=parseActionPath(parsed.pathname);
    const validatedBody=validateGenericMessagingBody(
      actionName,
      body
    );

    return this.executeAdvertisedAction(
      marketplaceId,
      parsed.pathname,
      validatedBody,
      approved
    );
  }

  async sendAttachmentAction(
    marketplaceId:string,
    actionHref:string,
    body:unknown,
    approved=false
  ) {
    const parsed=new URL(
      actionHref,
      'https://sellingpartnerapi-na.amazon.com'
    );
    const {actionName}=parseActionPath(parsed.pathname);
    const validatedBody=validateAttachmentMessagingBody(
      actionName,
      body
    );

    return this.executeAdvertisedAction(
      marketplaceId,
      parsed.pathname,
      validatedBody,
      approved
    );
  }

  private async executeAdvertisedAction(
    marketplaceId:string,
    pathname:string,
    body:Record<string,unknown>,
    approved:boolean
  ) {
    const {
      amazonOrderId,
      actionName
    }=parseActionPath(pathname);

    const advertised=
      await this.getActionsForOrder(
        marketplaceId,
        amazonOrderId
      );

    const allowedPaths=new Set(
      [...collectHrefs(advertised)]
        .map(normalizePath)
    );

    if(!allowedPaths.has(pathname)){
      throw new Error(
        'Amazon did not advertise this Messaging action for the order'
      );
    }

    assertExecutionAllowed({
      risk:'high-risk-write',
      approved
    });

    const operation:OperationDescriptor={
      id:
        'messaging.executeAllowedAction.'+
        actionName+
        '.v1',
      method:'POST',
      path:pathname,
      risk:'high-risk-write',
      defaultRatePerSecond:1,
      defaultBurst:5
    };

    return this.client.request(
      operation,
      marketplaceId,
      {
        query:{
          marketplaceIds:marketplaceId
        },
        body
      }
    );
  }
}
