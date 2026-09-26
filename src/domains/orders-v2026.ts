import type { AmazonClient } from '../core/amazon-client.js';
import type { OperationDescriptor } from '../core/types.js';

export const SEARCH: OperationDescriptor = {
  id: 'orders.searchOrders.v2026-01-01',
  method: 'GET',
  path: '/orders/2026-01-01/orders',
  risk: 'read',
  defaultRatePerSecond: 0.0167,
  defaultBurst: 20
};

export const GET: OperationDescriptor = {
  id: 'orders.getOrder.v2026-01-01',
  method: 'GET',
  path: '/orders/2026-01-01/orders/{orderId}',
  risk: 'read',
  defaultRatePerSecond: 0.5,
  defaultBurst: 30
};

export type IncludedOrderData =
  | 'BUYER'
  | 'RECIPIENT'
  | 'FULFILLMENT'
  | 'PROCEEDS'
  | 'EXPENSE'
  | 'PROMOTION'
  | 'CANCELLATION'
  | 'PACKAGES'
  | 'TAX'
  | 'PAYMENT'
  | 'FULFILLMENT_ORDERS';

export class OrdersV2026 {
  constructor(private readonly client: AmazonClient) {}

  search(marketplaceId: string, input: {
    createdAfter?: string;
    createdBefore?: string;
    lastUpdatedAfter?: string;
    lastUpdatedBefore?: string;
    paginationToken?: string;
    maxResultsPerPage?: number;
    includedData?: IncludedOrderData[];
    fulfillmentStatuses?: string[];
    fulfilledBy?: string[];
  }) {
    return this.client.request(SEARCH, marketplaceId, {
      query: {
        marketplaceIds: marketplaceId,
        createdAfter: input.createdAfter,
        createdBefore: input.createdBefore,
        lastUpdatedAfter: input.lastUpdatedAfter,
        lastUpdatedBefore: input.lastUpdatedBefore,
        paginationToken: input.paginationToken,
        maxResultsPerPage: input.maxResultsPerPage,
        includedData: input.includedData?.join(','),
        fulfillmentStatuses: input.fulfillmentStatuses?.join(','),
        fulfilledBy: input.fulfilledBy?.join(',')
      }
    });
  }

  get(marketplaceId: string, orderId: string, includedData: IncludedOrderData[] = []) {
    const op = { ...GET, path: GET.path.replace('{orderId}', encodeURIComponent(orderId)) };
    return this.client.request(op, marketplaceId, {
      query: { includedData: includedData.length ? includedData.join(',') : undefined }
    });
  }
}
