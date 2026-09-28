import { describe, it, vi } from 'vitest';
import { SponsoredProductsReadService } from '../../src/ads/sp-read.js';
import { MID, PROFILE, assertContract, approved, mockRequest } from './harness.js';

export const COVERED_OP_IDS: string[] = [
  'ads.sp.listCampaigns.v3',
  'ads.sp.listAdGroups.v3',
  'ads.sp.listKeywords.v3',
  'ads.sp.listTargets.v3',
  'ads.sp.listProductAds.v3',
  'ads.sp.getCampaign.v3',
  'ads.sp.getAdGroup.v3',
  'ads.sp.getKeyword.v3',
  'ads.sp.getTarget.v3',
  'ads.sp.getProductAd.v3',
];

export function defineContractTests() {
  describe('sp-read http contract', () => {
    it('listCampaigns -> POST /sp/campaigns/list', async () => {
      const request = mockRequest();
      const svc = new SponsoredProductsReadService({ request } as any);
      await svc.listCampaigns('PROFILE1');
      assertContract(request, 'ads.sp.listCampaigns.v3', '/sp/campaigns/list');
    });
    it('listAdGroups -> POST /sp/adGroups/list', async () => {
      const request = mockRequest();
      const svc = new SponsoredProductsReadService({ request } as any);
      await svc.listAdGroups('PROFILE1');
      assertContract(request, 'ads.sp.listAdGroups.v3', '/sp/adGroups/list');
    });
    it('listKeywords -> POST /sp/keywords/list', async () => {
      const request = mockRequest();
      const svc = new SponsoredProductsReadService({ request } as any);
      await svc.listKeywords('PROFILE1');
      assertContract(request, 'ads.sp.listKeywords.v3', '/sp/keywords/list');
    });
    it('listTargets -> POST /sp/targets/list', async () => {
      const request = mockRequest();
      const svc = new SponsoredProductsReadService({ request } as any);
      await svc.listTargets('PROFILE1');
      assertContract(request, 'ads.sp.listTargets.v3', '/sp/targets/list');
    });
    it('listProductAds -> POST /sp/productAds/list', async () => {
      const request = mockRequest();
      const svc = new SponsoredProductsReadService({ request } as any);
      await svc.listProductAds('PROFILE1');
      assertContract(request, 'ads.sp.listProductAds.v3', '/sp/productAds/list');
    });
    it('getCampaign -> GET /sp/campaigns/{id}', async () => {
      const request = mockRequest();
      const svc = new SponsoredProductsReadService({ request } as any);
      await svc.getCampaign(PROFILE, 'CAMPAIGN1');
      assertContract(request, 'ads.sp.getCampaign.v3', '/sp/campaigns/CAMPAIGN1');
    });
    it('getAdGroup -> GET /sp/adGroups/{id}', async () => {
      const request = mockRequest();
      const svc = new SponsoredProductsReadService({ request } as any);
      await svc.getAdGroup(PROFILE, 'ADGROUP1');
      assertContract(request, 'ads.sp.getAdGroup.v3', '/sp/adGroups/ADGROUP1');
    });
    it('getKeyword -> GET /sp/keywords/{id}', async () => {
      const request = mockRequest();
      const svc = new SponsoredProductsReadService({ request } as any);
      await svc.getKeyword(PROFILE, 'KEYWORD1');
      assertContract(request, 'ads.sp.getKeyword.v3', '/sp/keywords/KEYWORD1');
    });
    it('getTarget -> GET /sp/targets/{id}', async () => {
      const request = mockRequest();
      const svc = new SponsoredProductsReadService({ request } as any);
      await svc.getTarget(PROFILE, 'TARGET1');
      assertContract(request, 'ads.sp.getTarget.v3', '/sp/targets/TARGET1');
    });
    it('getProductAd -> GET /sp/productAds/{id}', async () => {
      const request = mockRequest();
      const svc = new SponsoredProductsReadService({ request } as any);
      await svc.getProductAd(PROFILE, 'AD1');
      assertContract(request, 'ads.sp.getProductAd.v3', '/sp/productAds/AD1');
    });
  });
}
