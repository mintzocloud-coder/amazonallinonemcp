import type { AmazonClient } from '../core/amazon-client.js';
import type { OperationDescriptor } from '../core/types.js';

export const METRICS: OperationDescriptor = {
  id:'sales.getOrderMetrics.v1', method:'GET', path:'/sales/v1/orderMetrics',
  risk:'read', defaultRatePerSecond:0.5, defaultBurst:15
};

export class SalesService {
  constructor(private readonly client: AmazonClient) {}
  getOrderMetrics(marketplaceId: string, input: {
    start:string; end:string; granularity:'Hour'|'Day'|'Week'|'Month'|'Total'; asin?:string; sku?:string;
  }) {
    return this.client.request(METRICS, marketplaceId, { query:{
      marketplaceIds:marketplaceId,
      interval:`${input.start}--${input.end}`,
      granularity:input.granularity,
      asin:input.asin,
      sku:input.sku
    }});
  }
}
