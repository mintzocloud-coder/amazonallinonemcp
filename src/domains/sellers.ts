import type { AmazonClient } from '../core/amazon-client.js';
import type { OperationDescriptor } from '../core/types.js';

export const PARTICIPATIONS: OperationDescriptor = {
  id:'sellers.getMarketplaceParticipations', method:'GET', path:'/sellers/v1/marketplaceParticipations',
  risk:'read', defaultRatePerSecond:0.016, defaultBurst:15
};
export const ACCOUNT: OperationDescriptor = {
  id:'sellers.getAccount', method:'GET', path:'/sellers/v1/account',
  risk:'read', defaultRatePerSecond:0.016, defaultBurst:15
};

export class SellersService {
  constructor(private readonly client: AmazonClient) {}
  getMarketplaceParticipations(marketplaceId: string) {
    return this.client.request(PARTICIPATIONS, marketplaceId);
  }
  getAccount(marketplaceId: string) {
    return this.client.request(ACCOUNT, marketplaceId);
  }
}
