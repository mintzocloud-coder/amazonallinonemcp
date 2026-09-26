import type { AmazonClient } from '../core/amazon-client.js';
import type { OperationDescriptor } from '../core/types.js';

const CREATE: OperationDescriptor = {
  id:'dataKiosk.createQuery', method:'POST', path:'/dataKiosk/2023-11-15/queries',
  risk:'reversible-write', defaultRatePerSecond:0.5, defaultBurst:5
};
const GET: OperationDescriptor = {
  id:'dataKiosk.getQuery', method:'GET', path:'/dataKiosk/2023-11-15/queries/{queryId}',
  risk:'read', defaultRatePerSecond:0.5, defaultBurst:5
};
const LIST: OperationDescriptor = {
  id:'dataKiosk.listQueries', method:'GET', path:'/dataKiosk/2023-11-15/queries',
  risk:'read', defaultRatePerSecond:0.5, defaultBurst:5
};

export class DataKioskService {
  constructor(private readonly client: AmazonClient) {}
  create(marketplaceId: string, query: string) {
    return this.client.request(CREATE, marketplaceId, { body:{query} });
  }
  get(marketplaceId: string, queryId: string) {
    return this.client.request({...GET,path:GET.path.replace('{queryId}',encodeURIComponent(queryId))}, marketplaceId);
  }
  list(marketplaceId: string, paginationToken?: string) {
    return this.client.request(LIST, marketplaceId, { query:{paginationToken} });
  }
}
