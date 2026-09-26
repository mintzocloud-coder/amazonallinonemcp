import { describe, it, vi } from 'vitest';
import { RecommendationsService } from '../../src/ads/recommendations.js';
import { MID, PROFILE, assertContract, approved, mockRequest } from './harness.js';

export const COVERED_OP_IDS: string[] = [
  'ads.recommendations.sp.campaign.recommendations',
];

export function defineContractTests() {
  describe('recommendations http contract', () => {
    it('spCampaignRecommendations -> GET /sp/campaign/recommendations', async () => {
      const request = mockRequest();
      const svc = new RecommendationsService({ request } as any);
      await svc.spCampaignRecommendations('PROFILE1');
      assertContract(request, 'ads.recommendations.sp.campaign.recommendations', '/sp/campaign/recommendations');
    });
  });
}
