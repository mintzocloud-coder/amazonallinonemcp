import { describe, it, vi } from 'vitest';
import { PricingService } from '../../src/domains/pricing.js';
import { MID, PROFILE, assertContract, approved, mockRequest } from './harness.js';

export const COVERED_OP_IDS: string[] = [
  'pricing.getCompetitiveSummary.2022-05-01',
  'pricing.getFeaturedOfferExpectedPriceBatch.2022-05-01',
];

export function defineContractTests() {
  describe('pricing http contract', () => {
    it('competitiveSummary -> POST /batches/products/pricing/2022-05-01/items/competitiveSummary', async () => {
      const request = mockRequest();
      const svc = new PricingService({ request } as any);
      await svc.competitiveSummary('ATVPDKIKX0DER', ['ASIN1']);
      assertContract(request, 'pricing.getCompetitiveSummary.2022-05-01', '/batches/products/pricing/2022-05-01/items/competitiveSummary');
    });
    it('featuredOfferExpectedPrice -> POST /batches/products/pricing/2022-05-01/offer/featuredOfferExpectedPrice', async () => {
      const request = mockRequest();
      const svc = new PricingService({ request } as any);
      await svc.featuredOfferExpectedPrice('ATVPDKIKX0DER', [{sku:'SKU1'}]);
      assertContract(request, 'pricing.getFeaturedOfferExpectedPriceBatch.2022-05-01', '/batches/products/pricing/2022-05-01/offer/featuredOfferExpectedPrice');
    });
  });
}
