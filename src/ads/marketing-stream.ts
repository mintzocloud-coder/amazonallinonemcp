import { assertExecutionAllowed } from '../core/policy.js';
import {
  deepSubsetMismatches,
  verificationEvidence
} from '../core/verification.js';
import type { AdsClient, AdsOperation } from './client.js';

// Amazon Marketing Stream (AMS) subscriptions.
// Contract: amzn/ads-advanced-tools-docs Postman collection
// (Amazon_Ads_API.postman_collection.json), "Amazon Marketing Stream" section:
//   POST /streams/subscriptions                       create
//   GET  /streams/subscriptions                       list
//   GET  /streams/subscriptions/{subscriptionId}      read
//   PUT  /streams/subscriptions/{subscriptionId}      update (archival via
//                                                     {status:"ARCHIVED"})
// There is NO delete endpoint: a subscription is removed by updating it
// with status "ARCHIVED".

function op(
  id:string,
  method:AdsOperation['method'],
  path:string,
  risk:AdsOperation['risk']='read'
):AdsOperation {
  return {
    id:`ads.streams.${id}`,
    method,
    path,
    risk,
    defaultRatePerSecond:1,
    defaultBurst:5
  };
}

export const OPS= {
  createSubscription:op(
    'createSubscription',
    'POST',
    '/streams/subscriptions',
    'high-risk-write'
  ),
  listSubscriptions:op(
    'listSubscriptions',
    'GET',
    '/streams/subscriptions'
  ),
  getSubscription:op(
    'getSubscription',
    'GET',
    '/streams/subscriptions/{subscriptionId}'
  ),
  updateSubscription:op(
    'updateSubscription',
    'PUT',
    '/streams/subscriptions/{subscriptionId}',
    'high-risk-write'
  )
} as const;

function bind(path:string,subscriptionId:string|number):string {
  return path.replace(
    '{subscriptionId}',
    encodeURIComponent(String(subscriptionId))
  );
}

export interface StreamSubscriptionCreateInput {
  dataSetId:string;
  destinationArn:string;
  notes?:string;
  clientRequestToken?:string;
}

export interface StreamSubscriptionUpdateInput {
  notes?:string;
  status?:'ACTIVE'|'ARCHIVED';
}

export class MarketingStreamService {
  constructor(private readonly client:AdsClient) {}

  async createSubscription(
    profileId:string,
    input:StreamSubscriptionCreateInput & {approved?:boolean}
  ) {
    assertExecutionAllowed({
      risk:'high-risk-write',
      approved:input.approved
    });

    const result=await this.client.request<
      Record<string,unknown>
    >(
      OPS.createSubscription,
      profileId,
      {
        body:{
          dataSetId:input.dataSetId,
          destinationArn:input.destinationArn,
          ...(input.notes!==undefined
            ? {notes:input.notes}
            : {}),
          ...(input.clientRequestToken!==undefined
            ? {clientRequestToken:input.clientRequestToken}
            : {})
        }
      }
    );

    const subscriptionId=result.subscriptionId;
    if(
      typeof subscriptionId!=='string' &&
      typeof subscriptionId!=='number'
    ){
      throw new Error(
        'Marketing Stream subscription create returned no subscriptionId: '+
        JSON.stringify(result)
      );
    }

    const readBack=await this.getSubscription(
      profileId,
      subscriptionId
    );
    const mismatches=deepSubsetMismatches(
      readBack,
      {
        dataSetId:input.dataSetId,
        destinationArn:input.destinationArn,
        notes:input.notes
      },
      '$.subscription'
    );

    return {
      result,
      subscriptionId:String(subscriptionId),
      ...verificationEvidence({subscription:readBack},mismatches)
    };
  }

  listSubscriptions(profileId:string) {
    return this.client.request<
      Array<Record<string,unknown>>
    >(
      OPS.listSubscriptions,
      profileId
    );
  }

  getSubscription(
    profileId:string,
    subscriptionId:string|number
  ) {
    return this.client.request<
      Record<string,unknown>
    >(
      {
        ...OPS.getSubscription,
        path:bind(OPS.getSubscription.path,subscriptionId)
      },
      profileId
    );
  }

  async updateSubscription(
    profileId:string,
    input:StreamSubscriptionUpdateInput & {
      subscriptionId:string|number;
      approved?:boolean;
    }
  ) {
    assertExecutionAllowed({
      risk:'high-risk-write',
      approved:input.approved
    });

    const result=await this.client.request<
      Record<string,unknown>
    >(
      {
        ...OPS.updateSubscription,
        path:bind(OPS.updateSubscription.path,input.subscriptionId)
      },
      profileId,
      {
        body:{
          ...(input.notes!==undefined
            ? {notes:input.notes}
            : {}),
          ...(input.status!==undefined
            ? {status:input.status}
            : {})
        }
      }
    );

    const readBack=await this.getSubscription(
      profileId,
      input.subscriptionId
    );
    const mismatches=deepSubsetMismatches(
      readBack,
      {
        notes:input.notes,
        status:input.status
      },
      '$.subscription'
    );

    return {
      result,
      ...verificationEvidence({subscription:readBack},mismatches)
    };
  }
}
