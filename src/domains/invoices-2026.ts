import type { AmazonClient } from '../core/amazon-client.js';
import type { OperationDescriptor } from '../core/types.js';

export const HEADERS:OperationDescriptor={
  id:'invoices.getInvoiceHeaders.2026-06-25',
  method:'GET',
  path:'/finances/invoices/2026-06-25/invoices',
  risk:'read',
  defaultRatePerSecond:1,
  defaultBurst:1
};
export const GET:OperationDescriptor={
  id:'invoices.getInvoice.2026-06-25',
  method:'GET',
  path:'/finances/invoices/2026-06-25/invoices/{invoiceIdentifier}',
  risk:'read',
  defaultRatePerSecond:1,
  defaultBurst:1
};

export class Invoices2026Service {
  constructor(private readonly client:AmazonClient) {}

  getHeaders(marketplaceId:string,input:{
    nextToken?:string;
    fromIssueDate?:string;
    toIssueDate?:string;
    invoicesModifiedAfter?:string;
  }={}) {
    return this.client.request(HEADERS,marketplaceId,{query:{
      marketplaceId,
      nextToken:input.nextToken,
      fromIssueDate:input.fromIssueDate,
      toIssueDate:input.toIssueDate,
      invoicesModifiedAfter:input.invoicesModifiedAfter
    }});
  }

  getInvoice(
    marketplaceId:string,
    invoiceIdentifier:string,
    nextTokenForLineItems?:string
  ) {
    return this.client.request(
      {...GET,path:GET.path.replace('{invoiceIdentifier}',encodeURIComponent(invoiceIdentifier))},
      marketplaceId,
      {query:{marketplaceId,nextTokenForLineItems}}
    );
  }
}
