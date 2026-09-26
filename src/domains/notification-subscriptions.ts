import type { AmazonClient } from '../core/amazon-client.js';
import type { OperationDescriptor } from '../core/types.js';
import { assertExecutionAllowed } from '../core/policy.js';
import {
  deepSubsetMismatches,
  verificationEvidence
} from '../core/verification.js';

export const CREATE:OperationDescriptor={
  id:'notifications.createSubscription',
  method:'POST',
  path:'/notifications/v1/subscriptions/{notificationType}',
  risk:'reversible-write',
  defaultRatePerSecond:1,
  defaultBurst:5
};

export const GET:OperationDescriptor={
  id:'notifications.getSubscription',
  method:'GET',
  path:'/notifications/v1/subscriptions/{notificationType}',
  risk:'read',
  defaultRatePerSecond:1,
  defaultBurst:5
};

export const LIST:OperationDescriptor={
  id:'notifications.getSubscriptions',
  method:'GET',
  path:'/notifications/v1/subscriptions',
  risk:'read',
  defaultRatePerSecond:1,
  defaultBurst:5
};

export const DELETE:OperationDescriptor={
  id:'notifications.deleteSubscription',
  method:'DELETE',
  path:'/notifications/v1/subscriptions/{notificationType}/{subscriptionId}',
  risk:'reversible-write',
  defaultRatePerSecond:1,
  defaultBurst:5
};

export const GET_BY_ID:OperationDescriptor={
  id:'notifications.getSubscriptionById',
  method:'GET',
  path:'/notifications/v1/subscriptions/{notificationType}/{subscriptionId}',
  risk:'read',
  defaultRatePerSecond:1,
  defaultBurst:5
};

export const TEST:OperationDescriptor={
  id:'notifications.testNotification',
  method:'POST',
  path:'/notifications/v1/subscriptions/{notificationType}/testNotification',
  risk:'reversible-write',
  defaultRatePerSecond:1,
  defaultBurst:5
};

export interface Subscription {
  subscriptionId?:string;
  payloadVersion?:string;
  destinationId?:string;
  processingDirective?:unknown;
}

export interface SubscriptionResponse {
  payload?:Subscription;
  errors?:unknown;
}

interface SubscriptionsResponse {
  payload?:{
    subscriptions?:Subscription[];
    nextToken?:string;
  };
  errors?:unknown;
}

export class NotificationSubscriptionsService {
  constructor(private readonly client:AmazonClient) {}

  list(
    marketplaceId:string,
    input:{
      notificationType:string;
      payloadVersion?:string;
      pageSize?:number;
      nextToken?:string;
    }
  ) {
    return this.client.request<SubscriptionsResponse>(
      LIST,
      marketplaceId,
      {
        query:{
          notificationTypes:input.notificationType,
          payloadVersion:input.payloadVersion,
          pageSize:input.pageSize,
          nextToken:input.nextToken
        }
      }
    );
  }

  private async findById(
    marketplaceId:string,
    notificationType:string,
    subscriptionId:string,
    payloadVersion?:string,
    maxPages=5
  ):Promise<{
    subscription?:Subscription;
    exhausted:boolean;
    pages:number;
  }> {
    let nextToken:string|undefined;

    for(let page=1;page<=maxPages;page++){
      const response=await this.list(
        marketplaceId,
        {
          notificationType,
          payloadVersion,
          pageSize:100,
          nextToken
        }
      );

      const found=
        response.payload?.subscriptions?.find(
          subscription=>
            subscription.subscriptionId===
            subscriptionId
        );

      if(found){
        return {
          subscription:found,
          exhausted:false,
          pages:page
        };
      }

      nextToken=response.payload?.nextToken;
      if(!nextToken){
        return {
          exhausted:true,
          pages:page
        };
      }
    }

    return {
      exhausted:false,
      pages:maxPages
    };
  }

  async create(
    marketplaceId:string,
    input:{
      notificationType:string;
      destinationId:string;
      payloadVersion?:string;
      eventFilter?:Record<string,unknown>;
      filterExpression?:string;
      approved?:boolean;
    }
  ) {
    assertExecutionAllowed({
      risk:'reversible-write',
      approved:input.approved
    });

    const path=CREATE.path.replace(
      '{notificationType}',
      encodeURIComponent(
        input.notificationType
      )
    );

    const processingDirective=
      input.eventFilter||
      input.filterExpression
        ? {
            eventFilter:input.eventFilter,
            filterExpression:
              input.filterExpression
          }
        : undefined;

    const result=
      await this.client.request<SubscriptionResponse>(
        {
          ...CREATE,
          path
        },
        marketplaceId,
        {
          body:{
            payloadVersion:
              input.payloadVersion??'1.0',
            destinationId:
              input.destinationId,
            processingDirective
          }
        }
      );

    const id=result.payload?.subscriptionId;
    if(!id){
      throw new Error(
        'Notifications createSubscription returned no subscriptionId'
      );
    }

    const search=await this.findById(
      marketplaceId,
      input.notificationType,
      id,
      input.payloadVersion??'1.0'
    );

    const mismatches:string[]=[];

    if(!search.subscription){
      mismatches.push(
        search.exhausted
          ? 'Created subscription not found after exhausting subscription pages: '+id
          : 'Created subscription not found within bounded pagination; follow-up verification required: '+id
      );
    }else{
      mismatches.push(
        ...deepSubsetMismatches(
          search.subscription.subscriptionId,
          id,
          '$.subscriptionId'
        ),
        ...deepSubsetMismatches(
          search.subscription.destinationId,
          input.destinationId,
          '$.destinationId'
        ),
        ...deepSubsetMismatches(
          search.subscription.payloadVersion,
          input.payloadVersion??'1.0',
          '$.payloadVersion'
        ),
        ...deepSubsetMismatches(
          search.subscription.processingDirective,
          processingDirective,
          '$.processingDirective'
        )
      );
    }

    return {
      result,
      ...verificationEvidence(
        {
          subscription:
            search.subscription,
          pagesSearched:
            search.pages,
          exhausted:
            search.exhausted
        },
        mismatches
      )
    };
  }

  get(
    marketplaceId:string,
    notificationType:string,
    payloadVersion?:string
  ) {
    return this.client.request<SubscriptionResponse>(
      {
        ...GET,
        path:GET.path.replace(
          '{notificationType}',
          encodeURIComponent(
            notificationType
          )
        )
      },
      marketplaceId,
      {
        query:{payloadVersion}
      }
    );
  }

  getById(
    marketplaceId:string,
    notificationType:string,
    subscriptionId:string
  ) {
    return this.client.request<SubscriptionResponse>(
      {
        ...GET_BY_ID,
        path:GET_BY_ID.path
          .replace(
            '{notificationType}',
            encodeURIComponent(
              notificationType
            )
          )
          .replace(
            '{subscriptionId}',
            encodeURIComponent(
              subscriptionId
            )
          )
      },
      marketplaceId
    );
  }

  async test(
    marketplaceId:string,
    notificationType:string,
    approved=false
  ) {
    assertExecutionAllowed({
      risk:'reversible-write',
      approved
    });

    return this.client.request(
      {
        ...TEST,
        path:TEST.path.replace(
          '{notificationType}',
          encodeURIComponent(
            notificationType
          )
        )
      },
      marketplaceId
    );
  }

  async delete(
    marketplaceId:string,
    notificationType:string,
    subscriptionId:string,
    approved=false
  ) {
    assertExecutionAllowed({
      risk:'reversible-write',
      approved
    });

    const path=DELETE.path
      .replace(
        '{notificationType}',
        encodeURIComponent(
          notificationType
        )
      )
      .replace(
        '{subscriptionId}',
        encodeURIComponent(
          subscriptionId
        )
      );

    const result=
      await this.client.request(
        {
          ...DELETE,
          path
        },
        marketplaceId
      );

    const search=await this.findById(
      marketplaceId,
      notificationType,
      subscriptionId
    );

    const mismatches:string[]=[];

    if(search.subscription){
      mismatches.push(
        'Deleted subscription is still present: '+
        subscriptionId
      );
    }else if(!search.exhausted){
      mismatches.push(
        'Subscription absence could not be proven within bounded pagination; follow-up verification required: '+
        subscriptionId
      );
    }

    return {
      result,
      ...verificationEvidence(
        {
          subscription:
            search.subscription,
          pagesSearched:
            search.pages,
          exhausted:
            search.exhausted
        },
        mismatches
      )
    };
  }
}
