import { describe, it, vi } from 'vitest';
import { SponsoredProductsReadService } from '../../src/ads/sp-read.js';
import { MID, PROFILE, assertContract, approved, mockRequest } from './harness.js';

export const COVERED_OP_IDS: string[] = [
  'ads.sp.listCampaigns.v2',
  'ads.sp.listAdGroups.v2',
  'ads.sp.listKeywords.v2',
  'ads.sp.listTargets.v2',
  'ads.sp.listProductAds.v2',
  'ads.sp.getCampaign.v2',
  'ads.sp.getAdGroup.v2',
  'ads.sp.getKeyword.v2',
  'ads.sp.getTarget.v2',
  'ads.sp.getProductAd.v2',
];

export function defineContractTests() {
  describe('sp-read http contract', () => {
    it('listCampaigns -> GET /v2/sp/campaigns', async () => {
      const request = mockRequest();
      const svc = new SponsoredProductsReadService({ request } as any);
      await svc.listCampaigns('PROFILE1');
      assertContract(request, 'ads.sp.listCampaigns.v2', '/v2/sp/campaigns');
    });
    it('listAdGroups -> GET /v2/sp/adGroups', async () => {
      const request = mockRequest();
      const svc = new SponsoredProductsReadService({ request } as any);
      await svc.listAdGroups('PROFILE1');
      assertContract(request, 'ads.sp.listAdGroups.v2', '/v2/sp/adGroups');
    });
    it('listKeywords -> GET /v2/sp/keywords', async () => {
      const request = mockRequest();
      const svc = new SponsoredProductsReadService({ request } as any);
      await svc.listKeywords('PROFILE1');
      assertContract(request, 'ads.sp.listKeywords.v2', '/v2/sp/keywords');
    });
    it('listTargets -> GET /v2/sp/targets', async () => {
      const request = mockRequest();
      const svc = new SponsoredProductsReadService({ request } as any);
      await svc.listTargets('PROFILE1');
      assertContract(request, 'ads.sp.listTargets.v2', '/v2/sp/targets');
    });
    it('listProductAds -> GET /v2/sp/productAds', async () => {
      const request = mockRequest();
      const svc = new SponsoredProductsReadService({ request } as any);
      await svc.listProductAds('PROFILE1');
      assertContract(request, 'ads.sp.listProductAds.v2', '/v2/sp/productAds');
    });
    it('getCampaign -> GET /v2/sp/campaigns/{id}', async () => {
      const request = mockRequest();
      const svc = new SponsoredProductsReadService({ request } as any);
      await svc.getCampaign(PROFILE, 'CAMPAIGN1');
      assertContract(request, 'ads.sp.getCampaign.v2', '/v2/sp/campaigns/CAMPAIGN1');
    });
    it('getAdGroup -> GET /v2/sp/adGroups/{id}', async () => {
      const request = mockRequest();
      const svc = new SponsoredProductsReadService({ request } as any);
      await svc.getAdGroup(PROFILE, 'ADGROUP1');
      assertContract(request, 'ads.sp.getAdGroup.v2', '/v2/sp/adGroups/ADGROUP1');
    });
    it('getKeyword -> GET /v2/sp/keywords/{id}', async () => {
      const request = mockRequest();
      const svc = new SponsoredProductsReadService({ request } as any);
      await svc.getKeyword(PROFILE, 'KEYWORD1');
      assertContract(request, 'ads.sp.getKeyword.v2', '/v2/sp/keywords/KEYWORD1');
    });
    it('getTarget -> GET /v2/sp/targets/{id}', async () => {
      const request = mockRequest();
      const svc = new SponsoredProductsReadService({ request } as any);
      await svc.getTarget(PROFILE, 'TARGET1');
      assertContract(request, 'ads.sp.getTarget.v2', '/v2/sp/targets/TARGET1');
    });
    it('getProductAd -> GET /v2/sp/productAds/{id}', async () => {
      const request = mockRequest();
      const svc = new SponsoredProductsReadService({ request } as any);
      await svc.getProductAd(PROFILE, 'AD1');
      assertContract(request, 'ads.sp.getProductAd.v2', '/v2/sp/productAds/AD1');
    });
  });
}
