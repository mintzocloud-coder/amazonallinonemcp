import type { AmazonClient } from '../core/amazon-client.js';
import type { OperationDescriptor } from '../core/types.js';
import { assertExecutionAllowed } from '../core/policy.js';

const BASE='/finances/transfers/2024-06-01';
export const LIST_PAYOUTS:OperationDescriptor={id:'transfers.listPayouts',method:'GET',path:`${BASE}/payouts`,risk:'read',defaultRatePerSecond:0.5,defaultBurst:30};
export const PAYMENT_METHODS:OperationDescriptor={id:'transfers.getPayoutPaymentMethods',method:'GET',path:`${BASE}/paymentMethods`,risk:'read',defaultRatePerSecond:0.5,defaultBurst:30};
export const LIST_EXPECTED:OperationDescriptor={id:'transfers.listExpectedPayouts',method:'GET',path:`${BASE}/payouts/expected`,risk:'read',defaultRatePerSecond:0.5,defaultBurst:30};
export const INITIATE:OperationDescriptor={id:'transfers.initiatePayout',method:'POST',path:`${BASE}/payouts`,risk:'high-risk-write',defaultRatePerSecond:0.5,defaultBurst:30};

export class TransfersService {
  constructor(private readonly client:AmazonClient) {}

  listPayouts(marketplaceId:string,input:{
    createdAfter?:string;createdBefore?:string;nextToken?:string;pageSize?:number;
  }={}) {
    return this.client.request(LIST_PAYOUTS,marketplaceId,{query:{
      createdAfter:input.createdAfter,
      createdBefore:input.createdBefore,
      nextToken:input.nextToken,
      pageSize:input.pageSize
    }});
  }

  getPayoutPaymentMethods(marketplaceId:string) {
    return this.client.request(PAYMENT_METHODS,marketplaceId);
  }

  listExpectedPayouts(marketplaceId:string,input:{
    nextToken?:string;pageSize?:number;
  }={}) {
    return this.client.request(LIST_EXPECTED,marketplaceId,{query:{
      nextToken:input.nextToken,
      pageSize:input.pageSize
    }});
  }

  async initiatePayout(marketplaceId:string,input:{
    accountType:string;
  },approved=false) {
    assertExecutionAllowed({risk:'high-risk-write',approved});
    // Official InitiatePayoutRequest (transfers_2024-06-01): required fields are
    // marketplaceId and accountType; no amount/idempotencyKey in the schema.
    return this.client.request(INITIATE,marketplaceId,{body:{
      marketplaceId,
      accountType:input.accountType
    }});
  }
}
