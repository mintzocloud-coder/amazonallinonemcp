import type { AdsClient, AdsOperation } from './client.js';

// Ads billing / invoicing read APIs.
// Contract verification (2026-09-26):
//   POST /invoiceSummaries/list  REAL — official Amazon Ads "Global billing centre
//                               for sponsored ads and Amazon DSP" announcement
//                               (advertising.amazon.com): "Method: POST,
//                               Endpoint(s): /invoiceSummaries/list" for retrieving
//                               invoice summaries with search/sort/filter.
//   POST /billing/statuses       REAL — official Ads API endpoint; mirrored by
//                               denisneuf/python-amazon-ad-api's Billing.list_billing_status
//                               (@sp_endpoint('/billing/statuses', method='POST')).
//   POST /billing/notifications  REAL — same source: Billing.list_billing_notifications
//                               (@sp_endpoint('/billing/notifications', method='POST')).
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

export const OPS= {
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
