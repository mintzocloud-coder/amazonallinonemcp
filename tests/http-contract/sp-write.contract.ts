import { describe, it, vi } from 'vitest';
import { SponsoredProductsWriteService } from '../../src/ads/sp-write.js';
import { MID, PROFILE, assertContract, approved, mockRequest } from './harness.js';

export const COVERED_OP_IDS: string[] = [
  'ads.sp.updateCampaign.v3',
  'ads.sp.updateAdGroup.v3',
  'ads.sp.updateKeyword.v3',
  'ads.sp.createKeyword.v3',
  'ads.sp.createCampaign.v3', // covered by tests/ads-sp-v3-writes.test.ts
  'ads.sp.deleteCampaign.v3',
  'ads.sp.createAdGroup.v3',
  'ads.sp.deleteAdGroup.v3',
  'ads.sp.createProductAd.v3',
  'ads.sp.updateProductAd.v3',
  'ads.sp.deleteProductAd.v3',
];

export function defineContractTests() {
  describe('sp-write http contract', () => {
    it('updateCampaign -> PUT /sp/campaigns', async () => {
      const request = mockRequest();
      const svc = new SponsoredProductsWriteService({ request } as any);
      await approved('updateCampaign', () => svc.updateCampaign('PROFILE1', {campaignId:{} as any}));
      assertContract(request, 'ads.sp.updateCampaign.v3', '/sp/campaigns');
    });
    it('updateAdGroup -> PUT /sp/adGroups', async () => {
      const request = mockRequest();
      const svc = new SponsoredProductsWriteService({ request } as any);
      await approved('updateAdGroup', () => svc.updateAdGroup('PROFILE1', {adGroupId:{} as any}));
      assertContract(request, 'ads.sp.updateAdGroup.v3', '/sp/adGroups');
    });
    it('updateKeyword -> PUT /sp/keywords', async () => {
      const request = mockRequest();
      const svc = new SponsoredProductsWriteService({ request } as any);
      await approved('updateKeyword', () => svc.updateKeyword('PROFILE1', {keywordId:{} as any}));
      assertContract(request, 'ads.sp.updateKeyword.v3', '/sp/keywords');
    });
    it('createKeyword -> POST /sp/keywords', async () => {
      const request = mockRequest({keywords:{success:[{keywordId:'K1'}],error:[]}}, {campaignId:'C1',adGroupId:'AG1',keywordText:'x',matchType:'EXACT',state:'ENABLED'});
      const svc = new SponsoredProductsWriteService({ request } as any);
      await approved('createKeyword', () => svc.createKeyword('PROFILE1', {campaignId:'C1',adGroupId:'AG1',keywordText:'x',matchType:'EXACT'}));
      assertContract(request, 'ads.sp.createKeyword.v3', '/sp/keywords');
    });
    it('deleteCampaignV3 -> POST /sp/campaigns/delete', async () => {
      const request = mockRequest();
      const svc = new SponsoredProductsWriteService({ request } as any);
      await approved('deleteCampaignV3', () => svc.deleteCampaignV3('PROFILE1', {campaignId:{} as any}));
      assertContract(request, 'ads.sp.deleteCampaign.v3', '/sp/campaigns/delete');
    });
    it('createAdGroupV3 -> POST /sp/adGroups', async () => {
      const request = mockRequest({adGroupId:'AG1'}, {campaignId:'C1',name:'x',state:'PAUSED'});
      const svc = new SponsoredProductsWriteService({ request } as any);
      await approved('createAdGroupV3', () => svc.createAdGroupV3('PROFILE1', {campaignId:'C1',name:'x'}));
      assertContract(request, 'ads.sp.createAdGroup.v3', '/sp/adGroups');
    });
    it('deleteAdGroupV3 -> POST /sp/adGroups/delete', async () => {
      const request = mockRequest();
      const svc = new SponsoredProductsWriteService({ request } as any);
      await approved('deleteAdGroupV3', () => svc.deleteAdGroupV3('PROFILE1', {adGroupId:{} as any}));
      assertContract(request, 'ads.sp.deleteAdGroup.v3', '/sp/adGroups/delete');
    });
    it('createProductAdV3 -> POST /sp/productAds', async () => {
      const request = mockRequest({adId:'AD1'}, {campaignId:'C1',adGroupId:'AG1',asin:'x',state:'PAUSED'});
      const svc = new SponsoredProductsWriteService({ request } as any);
      await approved('createProductAdV3', () => svc.createProductAdV3('PROFILE1', {campaignId:'C1',adGroupId:'AG1',asin:'x'}));
      assertContract(request, 'ads.sp.createProductAd.v3', '/sp/productAds');
    });
    it('updateProductAdV3 -> PUT /sp/productAds', async () => {
      const request = mockRequest();
      const svc = new SponsoredProductsWriteService({ request } as any);
      await approved('updateProductAdV3', () => svc.updateProductAdV3('PROFILE1', {adId:{} as any}));
      assertContract(request, 'ads.sp.updateProductAd.v3', '/sp/productAds');
    });
    it('deleteProductAdV3 -> POST /sp/productAds/delete', async () => {
      const request = mockRequest();
      const svc = new SponsoredProductsWriteService({ request } as any);
      await approved('deleteProductAdV3', () => svc.deleteProductAdV3('PROFILE1', {adId:{} as any}));
      assertContract(request, 'ads.sp.deleteProductAd.v3', '/sp/productAds/delete');
    });
  });
}
