import type { AmazonClient } from '../core/amazon-client.js';
import type { OperationDescriptor } from '../core/types.js';
import { assertExecutionAllowed } from '../core/policy.js';

export const CREATE: OperationDescriptor = {
  id:'dataKiosk.createQuery', method:'POST', path:'/dataKiosk/2023-11-15/queries',
  risk:'reversible-write', defaultRatePerSecond:0.5, defaultBurst:5
};
export const GET: OperationDescriptor = {
  id:'dataKiosk.getQuery', method:'GET', path:'/dataKiosk/2023-11-15/queries/{queryId}',
  risk:'read', defaultRatePerSecond:0.5, defaultBurst:5
};
export const LIST: OperationDescriptor = {
  id:'dataKiosk.listQueries', method:'GET', path:'/dataKiosk/2023-11-15/queries',
  risk:'read', defaultRatePerSecond:0.5, defaultBurst:5
};
export const CANCEL: OperationDescriptor = {
  id:'dataKiosk.cancelQuery', method:'DELETE', path:'/dataKiosk/2023-11-15/queries/{queryId}',
  risk:'reversible-write', defaultRatePerSecond:0.5, defaultBurst:5
};
export const DOCUMENT: OperationDescriptor = {
  id:'dataKiosk.getDocument', method:'GET', path:'/dataKiosk/2023-11-15/documents/{documentId}',
  risk:'read', defaultRatePerSecond:0.5, defaultBurst:5
};

export class DataKioskService {
  constructor(private readonly client: AmazonClient) {}
  create(marketplaceId: string, query: string, approved=false) {
    assertExecutionAllowed({risk:'reversible-write',approved});
    return this.client.request(CREATE, marketplaceId, { body:{query} });
  }
  get(marketplaceId: string, queryId: string) {
    return this.client.request({...GET,path:GET.path.replace('{queryId}',encodeURIComponent(queryId))}, marketplaceId);
  }
  list(marketplaceId: string, paginationToken?: string) {
    return this.client.request(LIST, marketplaceId, { query:{paginationToken} });
  }
  cancel(marketplaceId: string, queryId: string, approved=false) {
    assertExecutionAllowed({risk:'reversible-write',approved});
    return this.client.request({...CANCEL,path:CANCEL.path.replace('{queryId}',encodeURIComponent(queryId))}, marketplaceId);
  }
  getDocument(marketplaceId: string, documentId: string) {
    return this.client.request({...DOCUMENT,path:DOCUMENT.path.replace('{documentId}',encodeURIComponent(documentId))}, marketplaceId);
  }
}
