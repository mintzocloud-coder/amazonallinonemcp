import { describe, it, vi } from 'vitest';
import { SponsoredProductsGuidanceService } from '../../src/ads/sp-guidance.js';
import { MID, PROFILE, assertContract, approved, mockRequest } from './harness.js';

export const COVERED_OP_IDS: string[] = [
  'ads.sp.keywordRecommendations.v3', // covered by tests/ads-negatives-guidance-budget.test.ts
  'ads.sp.bidRecommendations.v3',
  'ads.sp.productRecommendations.v3',
  'ads.sp.categoryRecommendations.v3',
  'ads.sp.budgetRecommendations.v3',
];

export function defineContractTests() {
  describe('sp-guidance http contract', () => {
    it('bidRecommendations -> POST /sp/targets/bid/recommendations', async () => {
      const request = mockRequest();
      const svc = new SponsoredProductsGuidanceService({ request } as any);
      await svc.bidRecommendations('PROFILE1');
      assertContract(request, 'ads.sp.bidRecommendations.v3', '/sp/targets/bid/recommendations');
    });
    it('productRecommendations -> POST /sp/targets/products/recommendations', async () => {
      const request = mockRequest();
      const svc = new SponsoredProductsGuidanceService({ request } as any);
      await svc.productRecommendations('PROFILE1', {adAsins:{} as any});
      assertContract(request, 'ads.sp.productRecommendations.v3', '/sp/targets/products/recommendations');
    });
    it('categoryRecommendations -> POST /sp/targets/categories/recommendations', async () => {
      const request = mockRequest();
      const svc = new SponsoredProductsGuidanceService({ request } as any);
      await svc.categoryRecommendations('PROFILE1', {asins:{} as any});
      assertContract(request, 'ads.sp.categoryRecommendations.v3', '/sp/targets/categories/recommendations');
    });
    it('budgetRecommendations -> POST /sp/campaigns/budgetRecommendations', async () => {
      const request = mockRequest();
      const svc = new SponsoredProductsGuidanceService({ request } as any);
      await svc.budgetRecommendations('PROFILE1', {campaignIds:{} as any});
      assertContract(request, 'ads.sp.budgetRecommendations.v3', '/sp/campaigns/budgetRecommendations');
    });
  });
}
