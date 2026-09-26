import { describe, it, vi } from 'vitest';
import { SponsoredProductsNegativesService } from '../../src/ads/sp-negatives.js';
import { PROFILE, assertContract, approved } from './harness.js';

// Hand-written: public methods delegate to private kind-dispatched helpers
// (createResource/updateResource/deleteResource/listResource), so the
// operation descriptor is chosen at runtime from the negative kind.
export const COVERED_OP_IDS: string[] = [
  'ads.sp.listNegativeKeywords.v3',
  'ads.sp.createNegativeKeywords.v3',
  'ads.sp.updateNegativeKeywords.v3',
  'ads.sp.deleteNegativeKeywords.v3',
  'ads.sp.listNegativeTargets.v3',
  'ads.sp.createNegativeTargets.v3',
  'ads.sp.updateNegativeTargets.v3',
  'ads.sp.deleteNegativeTargets.v3',
  'ads.sp.listCampaignNegativeKeywords.v3',
  'ads.sp.createCampaignNegativeKeywords.v3',
  'ads.sp.updateCampaignNegativeKeywords.v3',
  'ads.sp.deleteCampaignNegativeKeywords.v3',
  'ads.sp.listCampaignNegativeTargets.v3',
  'ads.sp.createCampaignNegativeTargets.v3',
  'ads.sp.updateCampaignNegativeTargets.v3',
  'ads.sp.deleteCampaignNegativeTargets.v3',
];

export function defineContractTests() {
  describe('sp-negatives http contract', () => {
    it('listNegativeKeywords -> POST /sp/negativeKeywords/list', async () => {
      const request = vi.fn().mockResolvedValue([]);
      const svc = new SponsoredProductsNegativesService({ request } as any);
      await svc.listNegativeKeywords(PROFILE, {});
      assertContract(request, 'ads.sp.listNegativeKeywords.v3', '/sp/negativeKeywords/list');
    });

    it('createNegativeKeywords -> POST /sp/negativeKeywords', async () => {
      const request = vi.fn().mockResolvedValue([]);
      const svc = new SponsoredProductsNegativesService({ request } as any);
      await approved('createNegativeKeywords', () => svc.createNegativeKeywords(PROFILE, {items:[]}));
      assertContract(request, 'ads.sp.createNegativeKeywords.v3', '/sp/negativeKeywords');
    });

    it('updateNegativeKeywords -> PUT /sp/negativeKeywords', async () => {
      const request = vi.fn().mockResolvedValue([]);
      const svc = new SponsoredProductsNegativesService({ request } as any);
      await approved('updateNegativeKeywords', () => svc.updateNegativeKeywords(PROFILE, {items:[]}));
      assertContract(request, 'ads.sp.updateNegativeKeywords.v3', '/sp/negativeKeywords');
    });

    it('deleteNegativeKeywords -> POST /sp/negativeKeywords/delete', async () => {
      const request = vi.fn().mockResolvedValue([]);
      const svc = new SponsoredProductsNegativesService({ request } as any);
      await approved('deleteNegativeKeywords', () => svc.deleteNegativeKeywords(PROFILE, {ids:[]}));
      assertContract(request, 'ads.sp.deleteNegativeKeywords.v3', '/sp/negativeKeywords/delete');
    });

    it('listNegativeTargets -> POST /sp/negativeTargets/list', async () => {
      const request = vi.fn().mockResolvedValue([]);
      const svc = new SponsoredProductsNegativesService({ request } as any);
      await svc.listNegativeTargets(PROFILE, {});
      assertContract(request, 'ads.sp.listNegativeTargets.v3', '/sp/negativeTargets/list');
    });

    it('createNegativeTargets -> POST /sp/negativeTargets', async () => {
      const request = vi.fn().mockResolvedValue([]);
      const svc = new SponsoredProductsNegativesService({ request } as any);
      await approved('createNegativeTargets', () => svc.createNegativeTargets(PROFILE, {items:[]}));
      assertContract(request, 'ads.sp.createNegativeTargets.v3', '/sp/negativeTargets');
    });

    it('updateNegativeTargets -> PUT /sp/negativeTargets', async () => {
      const request = vi.fn().mockResolvedValue([]);
      const svc = new SponsoredProductsNegativesService({ request } as any);
      await approved('updateNegativeTargets', () => svc.updateNegativeTargets(PROFILE, {items:[]}));
      assertContract(request, 'ads.sp.updateNegativeTargets.v3', '/sp/negativeTargets');
    });

    it('deleteNegativeTargets -> POST /sp/negativeTargets/delete', async () => {
      const request = vi.fn().mockResolvedValue([]);
      const svc = new SponsoredProductsNegativesService({ request } as any);
      await approved('deleteNegativeTargets', () => svc.deleteNegativeTargets(PROFILE, {ids:[]}));
      assertContract(request, 'ads.sp.deleteNegativeTargets.v3', '/sp/negativeTargets/delete');
    });

    it('listCampaignNegativeKeywords -> POST /sp/campaignNegativeKeywords/list', async () => {
      const request = vi.fn().mockResolvedValue([]);
      const svc = new SponsoredProductsNegativesService({ request } as any);
      await svc.listCampaignNegativeKeywords(PROFILE, {});
      assertContract(request, 'ads.sp.listCampaignNegativeKeywords.v3', '/sp/campaignNegativeKeywords/list');
    });

    it('createCampaignNegativeKeywords -> POST /sp/campaignNegativeKeywords', async () => {
      const request = vi.fn().mockResolvedValue([]);
      const svc = new SponsoredProductsNegativesService({ request } as any);
      await approved('createCampaignNegativeKeywords', () => svc.createCampaignNegativeKeywords(PROFILE, {items:[]}));
      assertContract(request, 'ads.sp.createCampaignNegativeKeywords.v3', '/sp/campaignNegativeKeywords');
    });

    it('updateCampaignNegativeKeywords -> PUT /sp/campaignNegativeKeywords', async () => {
      const request = vi.fn().mockResolvedValue([]);
      const svc = new SponsoredProductsNegativesService({ request } as any);
      await approved('updateCampaignNegativeKeywords', () => svc.updateCampaignNegativeKeywords(PROFILE, {items:[]}));
      assertContract(request, 'ads.sp.updateCampaignNegativeKeywords.v3', '/sp/campaignNegativeKeywords');
    });

    it('deleteCampaignNegativeKeywords -> POST /sp/campaignNegativeKeywords/delete', async () => {
      const request = vi.fn().mockResolvedValue([]);
      const svc = new SponsoredProductsNegativesService({ request } as any);
      await approved('deleteCampaignNegativeKeywords', () => svc.deleteCampaignNegativeKeywords(PROFILE, {ids:[]}));
      assertContract(request, 'ads.sp.deleteCampaignNegativeKeywords.v3', '/sp/campaignNegativeKeywords/delete');
    });

    it('listCampaignNegativeTargets -> POST /sp/campaignNegativeTargets/list', async () => {
      const request = vi.fn().mockResolvedValue([]);
      const svc = new SponsoredProductsNegativesService({ request } as any);
      await svc.listCampaignNegativeTargets(PROFILE, {});
      assertContract(request, 'ads.sp.listCampaignNegativeTargets.v3', '/sp/campaignNegativeTargets/list');
    });

    it('createCampaignNegativeTargets -> POST /sp/campaignNegativeTargets', async () => {
      const request = vi.fn().mockResolvedValue([]);
      const svc = new SponsoredProductsNegativesService({ request } as any);
      await approved('createCampaignNegativeTargets', () => svc.createCampaignNegativeTargets(PROFILE, {items:[]}));
      assertContract(request, 'ads.sp.createCampaignNegativeTargets.v3', '/sp/campaignNegativeTargets');
    });

    it('updateCampaignNegativeTargets -> PUT /sp/campaignNegativeTargets', async () => {
      const request = vi.fn().mockResolvedValue([]);
      const svc = new SponsoredProductsNegativesService({ request } as any);
      await approved('updateCampaignNegativeTargets', () => svc.updateCampaignNegativeTargets(PROFILE, {items:[]}));
      assertContract(request, 'ads.sp.updateCampaignNegativeTargets.v3', '/sp/campaignNegativeTargets');
    });

    it('deleteCampaignNegativeTargets -> POST /sp/campaignNegativeTargets/delete', async () => {
      const request = vi.fn().mockResolvedValue([]);
      const svc = new SponsoredProductsNegativesService({ request } as any);
      await approved('deleteCampaignNegativeTargets', () => svc.deleteCampaignNegativeTargets(PROFILE, {ids:[]}));
      assertContract(request, 'ads.sp.deleteCampaignNegativeTargets.v3', '/sp/campaignNegativeTargets/delete');
    });

  });
}
