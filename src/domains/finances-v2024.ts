import type { AmazonClient } from '../core/amazon-client.js';
import type { OperationDescriptor } from '../core/types.js';

export const LIST: OperationDescriptor = {
  id: 'finances.listTransactions.v2024-06-19',
  method: 'GET',
  path: '/finances/2024-06-19/transactions',
  risk: 'read',
  defaultRatePerSecond: 0.5,
  defaultBurst: 30
};

export const BALANCES: OperationDescriptor = {
  id: 'finances.listBalances.v2024-06-19',
  method: 'GET',
  path: '/finances/2024-06-19/balances',
  risk: 'read',
  defaultRatePerSecond: 0.5,
  defaultBurst: 30
};

export const SUMMARY: OperationDescriptor = {
  id: 'finances.getSummary.v2024-06-19',
  method: 'GET',
  path: '/finances/2024-06-19/summary',
  risk: 'read',
  defaultRatePerSecond: 0.5,
  defaultBurst: 30
};

export class FinancesV2024 {
  constructor(private readonly client: AmazonClient) {}

  listTransactions(marketplaceId: string, input: {
    postedAfter?: string;
    postedBefore?: string;
    nextToken?: string;
    transactionStatus?: 'RELEASED' | 'DEFERRED' | 'DEFERRED_RELEASED';
    relatedIdentifierName?: string;
    relatedIdentifierValue?: string;
  }) {
    return this.client.request(LIST, marketplaceId, {
      query: {
        postedAfter: input.postedAfter,
        postedBefore: input.postedBefore,
        marketplaceId,
        nextToken: input.nextToken,
        transactionStatus: input.transactionStatus,
        relatedIdentifierName: input.relatedIdentifierName,
        relatedIdentifierValue: input.relatedIdentifierValue
      }
    });
  }

  listBalances(marketplaceId: string, input: {
    nextToken?: string;
    pageSize?: number;
  } = {}) {
    return this.client.request(BALANCES, marketplaceId, {
      query: {
        marketplaceId,
        nextToken: input.nextToken,
        pageSize: input.pageSize
      }
    });
  }

  getSummary(marketplaceId: string, input: {
    postedAfter?: string;
    postedBefore?: string;
  } = {}) {
    return this.client.request(SUMMARY, marketplaceId, {
      query: {
        marketplaceId,
        postedAfter: input.postedAfter,
        postedBefore: input.postedBefore
      }
    });
  }
}
