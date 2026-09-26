import { describe, it, vi } from 'vitest';
import { SponsoredDisplayV3Service } from '../../src/ads/sd-v3.js';
import { MID, PROFILE, assertContract, approved, mockRequest } from './harness.js';

export const COVERED_OP_IDS: string[] = [
  'ads.sd.campaigns.v3',
  'ads.sd.createCampaigns.v3',
  'ads.sd.adGroups.v3',
  'ads.sd.createAdGroups.v3',
  'ads.sd.productAds.v3',
  'ads.sd.creatives.v3',
  'ads.sd.createCreatives.v3', // covered by tests/ads-sd-creatives.test.ts
  'ads.sd.updateCreatives.v3',
  'ads.sd.targets.v3',
  'ads.sd.createTargets.v3',
  'ads.sd.audienceTaxonomy.v3',
  'ads.sd.updateBudgetRules.v3',
  'ads.sd.getBudgetRule.v3',
];

export function defineContractTests() {
  describe('sd-v3 http contract', () => {
    it('listCampaigns -> GET /sd/campaigns', async () => {
      const request = mockRequest();
      const svc = new SponsoredDisplayV3Service({ request } as any);
      await svc.listCampaigns('PROFILE1');
      assertContract(request, 'ads.sd.campaigns.v3', '/sd/campaigns');
    });
    it('createCampaign -> POST /sd/campaigns', async () => {
      const request = mockRequest([{campaignId:'C1'}], [{campaignId:'C1'}]);
      const svc = new SponsoredDisplayV3Service({ request } as any);
      await approved('createCampaign', () => svc.createCampaign('PROFILE1', {name:'x',budget:1,startDate:'x',costType:'cpc',tactic:'T00020'}));
      assertContract(request, 'ads.sd.createCampaigns.v3', '/sd/campaigns');
    });
    it('listAdGroups -> GET /sd/adGroups', async () => {
      const request = mockRequest();
      const svc = new SponsoredDisplayV3Service({ request } as any);
      await svc.listAdGroups('PROFILE1');
      assertContract(request, 'ads.sd.adGroups.v3', '/sd/adGroups');
    });
    it('createAdGroup -> POST /sd/adGroups', async () => {
      const request = mockRequest([{adGroupId:'AG1'}], [{adGroupId:'AG1'}]);
      const svc = new SponsoredDisplayV3Service({ request } as any);
      await approved('createAdGroup', () => svc.createAdGroup('PROFILE1', {campaignId:'123',name:'x',defaultBid:1}));
      assertContract(request, 'ads.sd.createAdGroups.v3', '/sd/adGroups');
    });
    it('listProductAds -> GET /sd/productAds', async () => {
      const request = mockRequest();
      const svc = new SponsoredDisplayV3Service({ request } as any);
      await svc.listProductAds('PROFILE1');
      assertContract(request, 'ads.sd.productAds.v3', '/sd/productAds');
    });
    it('listCreatives -> GET /sd/creatives', async () => {
      const request = mockRequest();
      const svc = new SponsoredDisplayV3Service({ request } as any);
      await svc.listCreatives('PROFILE1');
      assertContract(request, 'ads.sd.creatives.v3', '/sd/creatives');
    });
    it('updateCreatives -> PUT /sd/creatives', async () => {
      const request = mockRequest([], [{creativeId:'CR1'}]);
      const svc = new SponsoredDisplayV3Service({ request } as any);
      await approved('updateCreatives', () => svc.updateCreatives('PROFILE1', {creatives:[{creativeId:'CR1'}]}));
      assertContract(request, 'ads.sd.updateCreatives.v3', '/sd/creatives');
    });
    it('listTargets -> GET /sd/targets', async () => {
      const request = mockRequest();
      const svc = new SponsoredDisplayV3Service({ request } as any);
      await svc.listTargets('PROFILE1');
      assertContract(request, 'ads.sd.targets.v3', '/sd/targets');
    });
    it('createAudienceTarget -> POST /sd/targets', async () => {
      const request = mockRequest([{targetId:'T1'}], [{targetId:'T1'}]);
      const svc = new SponsoredDisplayV3Service({ request } as any);
      await approved('createAudienceTarget', () => svc.createAudienceTarget('PROFILE1', {adGroupId:'123',audienceId:'x',bid:1}));
      assertContract(request, 'ads.sd.createTargets.v3', '/sd/targets');
    });
    it('listAudienceTaxonomy -> POST /audiences/taxonomy/list', async () => {
      const request = mockRequest();
      const svc = new SponsoredDisplayV3Service({ request } as any);
      await svc.listAudienceTaxonomy('PROFILE1');
      assertContract(request, 'ads.sd.audienceTaxonomy.v3', '/audiences/taxonomy/list');
    });
    it('updateBudgetRule -> PUT /sd/budgetRules (+ GET read-back)', async () => {
      const request = mockRequest();
      const svc = new SponsoredDisplayV3Service({ request } as any);
      await approved('updateBudgetRule', () => svc.updateBudgetRule(PROFILE, {ruleId:'RULE1'}));
      assertContract(request, 'ads.sd.updateBudgetRules.v3', '/sd/budgetRules');
      assertContract(request, 'ads.sd.getBudgetRule.v3', '/sd/budgetRules/RULE1');
    });
  });
}
