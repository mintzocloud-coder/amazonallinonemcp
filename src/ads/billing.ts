import type { AdsClient, AdsOperation } from './client.js';

// Ads billing / invoicing read APIs.
// Endpoints:
//   POST /invoiceSummaries/list   invoice summary documents
//   POST /billing/statuses        billing account statuses
//   POST /billing/notifications   billing notifications
function op(
  id:string,
  method:AdsOperation['method'],
  path:string
):AdsOperation {
  return {
    id:`ads.billing.${id}`,
    method,
    path,
    risk:'read',
    defaultRatePerSecond:1,
    defaultBurst:5
  };
}

const OPS={
  invoiceSummaries:op(
    'invoiceSummaries.list',
    'POST',
    '/invoiceSummaries/list'
  ),
  statuses:op(
    'statuses',
    'POST',
    '/billing/statuses'
  ),
  notifications:op(
    'notifications',
    'POST',
    '/billing/notifications'
  )
} as const;

export class BillingService {
  constructor(private readonly client:AdsClient) {}

  listInvoiceSummaries(
    profileId:string,
    input:{
      payload?:Record<string,unknown>;
    }={}
  ) {
    return this.client.request<
      Record<string,unknown>
    >(
      OPS.invoiceSummaries,
      profileId,
      {body:input.payload??{}}
    );
  }

  billingStatuses(
    profileId:string,
    input:{
      payload?:Record<string,unknown>;
    }={}
  ) {
    return this.client.request<
      Record<string,unknown>
    >(
      OPS.statuses,
      profileId,
      {body:input.payload??{}}
    );
  }

  billingNotifications(
    profileId:string,
    input:{
      payload?:Record<string,unknown>;
    }={}
  ) {
    return this.client.request<
      Record<string,unknown>
    >(
      OPS.notifications,
      profileId,
      {body:input.payload??{}}
    );
  }
}
