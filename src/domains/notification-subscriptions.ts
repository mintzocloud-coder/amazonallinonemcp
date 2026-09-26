import type { AmazonClient } from '../core/amazon-client.js';
import type { OperationDescriptor } from '../core/types.js';
import { assertExecutionAllowed } from '../core/policy.js';

const CREATE:OperationDescriptor={id:'notifications.createSubscription',method:'POST',path:'/notifications/v1/subscriptions/{notificationType}',risk:'reversible-write',defaultRatePerSecond:1,defaultBurst:5};
const GET:OperationDescriptor={id:'notifications.getSubscription',method:'GET',path:'/notifications/v1/subscriptions/{notificationType}',risk:'read',defaultRatePerSecond:1,defaultBurst:5};
const LIST:OperationDescriptor={id:'notifications.getSubscriptions',method:'GET',path:'/notifications/v1/subscriptions',risk:'read',defaultRatePerSecond:1,defaultBurst:5};
const DELETE:OperationDescriptor={id:'notifications.deleteSubscription',method:'DELETE',path:'/notifications/v1/subscriptions/{notificationType}/{subscriptionId}',risk:'reversible-write',defaultRatePerSecond:1,defaultBurst:5};

export class NotificationSubscriptionsService {
  constructor(private readonly client:AmazonClient) {}

  list(marketplaceId:string,input:{
    notificationType:string;payloadVersion?:string;pageSize?:number;nextToken?:string;
  }) {
    return this.client.request(LIST,marketplaceId,{query:{
      notificationTypes:input.notificationType,
      payloadVersion:input.payloadVersion,
      pageSize:input.pageSize,
      nextToken:input.nextToken
    }});
  }

  create(marketplaceId:string,input:{
    notificationType:string;destinationId:string;payloadVersion?:string;
    eventFilter?:Record<string,unknown>;filterExpression?:string;approved?:boolean;
  }) {
    assertExecutionAllowed({risk:'reversible-write',approved:input.approved});
    const path=CREATE.path.replace('{notificationType}',encodeURIComponent(input.notificationType));
    const processingDirective=input.eventFilter||input.filterExpression
      ? {eventFilter:input.eventFilter,filterExpression:input.filterExpression}
      : undefined;
    return this.client.request({...CREATE,path},marketplaceId,{body:{
      payloadVersion:input.payloadVersion??'1.0',
      destinationId:input.destinationId,
      processingDirective
    }});
  }

  get(marketplaceId:string,notificationType:string,payloadVersion?:string) {
    return this.client.request(
      {...GET,path:GET.path.replace('{notificationType}',encodeURIComponent(notificationType))},
      marketplaceId,
      {query:{payloadVersion}}
    );
  }

  delete(marketplaceId:string,notificationType:string,subscriptionId:string,approved=false) {
    assertExecutionAllowed({risk:'reversible-write',approved});
    const path=DELETE.path
      .replace('{notificationType}',encodeURIComponent(notificationType))
      .replace('{subscriptionId}',encodeURIComponent(subscriptionId));
    return this.client.request({...DELETE,path},marketplaceId);
  }
}
