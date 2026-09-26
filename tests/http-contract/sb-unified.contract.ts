import { describe, it, vi } from 'vitest';
import { SponsoredBrandsUnifiedService } from '../../src/ads/sb-unified.js';
import { MID, PROFILE, assertContract, approved, mockRequest } from './harness.js';

export const COVERED_OP_IDS: string[] = [
  'ads.sb.unified.createCampaigns.v1',
  'ads.sb.unified.queryCampaigns.v1',
  'ads.sb.unified.updateCampaigns.v1',
  'ads.sb.unified.createAdGroups.v1',
  'ads.sb.unified.deleteCampaigns.v1',
  'ads.sb.unified.queryAdGroups.v1',
  'ads.sb.unified.updateAdGroups.v1',
  'ads.sb.unified.createAds.v1',
  'ads.sb.unified.deleteAdGroups.v1',
  'ads.sb.unified.queryAds.v1',
  'ads.sb.unified.updateAds.v1',
  'ads.sb.unified.createTargets.v1',
  'ads.sb.unified.deleteAds.v1',
  'ads.sb.unified.queryTargets.v1',
  'ads.sb.unified.deleteTargets.v1',
  'ads.sb.unified.updateTargets.v1',
];

export function defineContractTests() {
  describe('sb-unified http contract', () => {
    it('createCampaign -> POST /adsApi/v1/create/campaigns', async () => {
      const request = mockRequest({success:[{campaign:{campaignId:'X1'}}]}, {campaigns:[{}]});
      const svc = new SponsoredBrandsUnifiedService({ request } as any);
      await approved('createCampaign', () => svc.createCampaign('PROFILE1', {name:'x',costType:'CPC',startDateTime:'x',budgetValue:1}));
      assertContract(request, 'ads.sb.unified.createCampaigns.v1', '/adsApi/v1/create/campaigns');
    });
    it('listCampaigns -> POST /adsApi/v1/query/campaigns', async () => {
      const request = mockRequest();
      const svc = new SponsoredBrandsUnifiedService({ request } as any);
      await svc.listCampaigns('PROFILE1');
      assertContract(request, 'ads.sb.unified.queryCampaigns.v1', '/adsApi/v1/query/campaigns');
    });
    it('updateCampaign -> POST /adsApi/v1/update/campaigns', async () => {
      const request = mockRequest({}, {campaigns:[{}]});
      const svc = new SponsoredBrandsUnifiedService({ request } as any);
      await approved('updateCampaign', () => svc.updateCampaign('PROFILE1', {campaignId:'x'}));
      assertContract(request, 'ads.sb.unified.updateCampaigns.v1', '/adsApi/v1/update/campaigns');
    });
    it('createAdGroup -> POST /adsApi/v1/create/adGroups', async () => {
      const request = mockRequest({success:[{adGroup:{adGroupId:'X1'}}]}, {adGroups:[{}]});
      const svc = new SponsoredBrandsUnifiedService({ request } as any);
      await approved('createAdGroup', () => svc.createAdGroup('PROFILE1', {campaignId:'x',name:'x'}));
      assertContract(request, 'ads.sb.unified.createAdGroups.v1', '/adsApi/v1/create/adGroups');
    });
    it('deleteCampaign -> POST /adsApi/v1/delete/campaigns', async () => {
      const request = mockRequest();
      const svc = new SponsoredBrandsUnifiedService({ request } as any);
      await approved('deleteCampaign', () => svc.deleteCampaign('PROFILE1', 'CAMPAIGN1'));
      assertContract(request, 'ads.sb.unified.deleteCampaigns.v1', '/adsApi/v1/delete/campaigns');
    });
    it('listAdGroups -> POST /adsApi/v1/query/adGroups', async () => {
      const request = mockRequest();
      const svc = new SponsoredBrandsUnifiedService({ request } as any);
      await svc.listAdGroups('PROFILE1');
      assertContract(request, 'ads.sb.unified.queryAdGroups.v1', '/adsApi/v1/query/adGroups');
    });
    it('updateAdGroup -> POST /adsApi/v1/update/adGroups', async () => {
      const request = mockRequest({}, {adGroups:[{}]});
      const svc = new SponsoredBrandsUnifiedService({ request } as any);
      await approved('updateAdGroup', () => svc.updateAdGroup('PROFILE1', {adGroupId:'x'}));
      assertContract(request, 'ads.sb.unified.updateAdGroups.v1', '/adsApi/v1/update/adGroups');
    });
    it('createAd -> POST /adsApi/v1/create/ads', async () => {
      const request = mockRequest({success:[{ad:{adId:'X1'}}]}, {ads:[{}]});
      const svc = new SponsoredBrandsUnifiedService({ request } as any);
      await approved('createAd', () => svc.createAd('PROFILE1', {adGroupId:'x',name:'x',creative:{} as any}));
      assertContract(request, 'ads.sb.unified.createAds.v1', '/adsApi/v1/create/ads');
    });
    it('deleteAdGroup -> POST /adsApi/v1/delete/adGroups', async () => {
      const request = mockRequest();
      const svc = new SponsoredBrandsUnifiedService({ request } as any);
      await approved('deleteAdGroup', () => svc.deleteAdGroup('PROFILE1', 'ADGROUP1'));
      assertContract(request, 'ads.sb.unified.deleteAdGroups.v1', '/adsApi/v1/delete/adGroups');
    });
    it('listAds -> POST /adsApi/v1/query/ads', async () => {
      const request = mockRequest();
      const svc = new SponsoredBrandsUnifiedService({ request } as any);
      await svc.listAds('PROFILE1');
      assertContract(request, 'ads.sb.unified.queryAds.v1', '/adsApi/v1/query/ads');
    });
    it('updateAd -> POST /adsApi/v1/update/ads', async () => {
      const request = mockRequest({}, {ads:[{}]});
      const svc = new SponsoredBrandsUnifiedService({ request } as any);
      await approved('updateAd', () => svc.updateAd('PROFILE1', {adId:'x'}));
      assertContract(request, 'ads.sb.unified.updateAds.v1', '/adsApi/v1/update/ads');
    });
    it('createTarget -> POST /adsApi/v1/create/targets', async () => {
      const request = mockRequest({success:[{target:{targetId:'X1'}}]}, {targets:[{}]});
      const svc = new SponsoredBrandsUnifiedService({ request } as any);
      await approved('createTarget', () => svc.createTarget('PROFILE1', {} as any));
      assertContract(request, 'ads.sb.unified.createTargets.v1', '/adsApi/v1/create/targets');
    });
    it('deleteAd -> POST /adsApi/v1/delete/ads', async () => {
      const request = mockRequest();
      const svc = new SponsoredBrandsUnifiedService({ request } as any);
      await approved('deleteAd', () => svc.deleteAd('PROFILE1', 'AD1'));
      assertContract(request, 'ads.sb.unified.deleteAds.v1', '/adsApi/v1/delete/ads');
    });
    it('listTargets -> POST /adsApi/v1/query/targets', async () => {
      const request = mockRequest();
      const svc = new SponsoredBrandsUnifiedService({ request } as any);
      await svc.listTargets('PROFILE1');
      assertContract(request, 'ads.sb.unified.queryTargets.v1', '/adsApi/v1/query/targets');
    });
    it('deleteTarget -> POST /adsApi/v1/delete/targets', async () => {
      const request = mockRequest();
      const svc = new SponsoredBrandsUnifiedService({ request } as any);
      await approved('deleteTarget', () => svc.deleteTarget('PROFILE1', 'TARGET1'));
      assertContract(request, 'ads.sb.unified.deleteTargets.v1', '/adsApi/v1/delete/targets');
    });
    it('updateTarget -> POST /adsApi/v1/update/targets', async () => {
      const request = mockRequest({}, {targets:[{}]});
      const svc = new SponsoredBrandsUnifiedService({ request } as any);
      await approved('updateTarget', () => svc.updateTarget('PROFILE1', {targetId:'x'}));
      assertContract(request, 'ads.sb.unified.updateTargets.v1', '/adsApi/v1/update/targets');
    });
  });
}
