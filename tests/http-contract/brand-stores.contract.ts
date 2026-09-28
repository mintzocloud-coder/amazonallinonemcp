import { describe, it, vi } from 'vitest';
import { BrandStoresService } from '../../src/ads/brand-stores.js';
import { MID, PROFILE, assertContract, approved, mockRequest } from './harness.js';

export const COVERED_OP_IDS: string[] = [
  'ads.stores.list',
  'ads.stores.insights',
];

export function defineContractTests() {
  describe('brand-stores http contract', () => {
    it('listStores -> POST /brand/stores/v1/stores/list', async () => {
      const request = mockRequest();
      const svc = new BrandStoresService({ request } as any);
      await svc.listStores('PROFILE1');
      assertContract(request, 'ads.stores.list', '/brand/stores/v1/stores/list');
    });
    it('storeInsights -> POST /stores/{brandEntityId}/insights', async () => {
      const request = mockRequest();
      const svc = new BrandStoresService({ request } as any);
      await svc.storeInsights(PROFILE, {brandEntityId:'BRAND1',startDate:'2026-01-01',endDate:'2026-01-31'});
      assertContract(request, 'ads.stores.insights', '/stores/BRAND1/insights');
    });
  });
}
