import type { AmazonClient } from '../core/amazon-client.js';
import type { OperationDescriptor } from '../core/types.js';

export const COMPETITIVE: OperationDescriptor = {
  id: 'pricing.getCompetitiveSummary.2022-05-01',
  method: 'POST',
  path: '/batches/products/pricing/2022-05-01/items/competitiveSummary',
  risk: 'read',
  defaultRatePerSecond: 0.033,
  defaultBurst: 1
};

export const FOEP: OperationDescriptor = {
  id: 'pricing.getFeaturedOfferExpectedPriceBatch.2022-05-01',
  method: 'POST',
  path: '/batches/products/pricing/2022-05-01/offer/featuredOfferExpectedPrice',
  risk: 'read',
  defaultRatePerSecond: 0.033,
  defaultBurst: 1
};

export type CompetitiveSummaryDataset =
  | 'featuredBuyingOptions'
  | 'referencePrices'
  | 'lowestPricedOffers'
  | 'similarItems';

export class PricingService {
  constructor(private readonly client: AmazonClient) {}

  competitiveSummary(
    marketplaceId: string,
    asins: string[],
    includedData: CompetitiveSummaryDataset[] = [
      'featuredBuyingOptions',
      'referencePrices',
      'lowestPricedOffers'
    ]
  ) {
    return this.client.request(COMPETITIVE, marketplaceId, {
      body: {
        requests: asins.slice(0, 20).map(asin => ({
          asin,
          marketplaceId,
          includedData,
          method: 'GET',
          uri: '/products/pricing/2022-05-01/items/competitiveSummary'
        }))
      }
    });
  }

  featuredOfferExpectedPrice(
    marketplaceId: string,
    requests: Array<{
      sku: string;
      segment?: {
        segmentDetails?: {
          sampleLocation?: {
            postalCode?: { countryCode: string; value: string };
          };
        };
      };
    }>
  ) {
    return this.client.request(FOEP, marketplaceId, {
      body: {
        requests: requests.slice(0, 40).map(request => ({
          marketplaceId,
          sku: request.sku,
          segment: request.segment,
          method: 'GET',
          uri: '/products/pricing/2022-05-01/offer/featuredOfferExpectedPrice'
        }))
      }
    });
  }
}
