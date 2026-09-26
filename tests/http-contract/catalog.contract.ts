import { describe, it, vi } from 'vitest';
import { CatalogService } from '../../src/domains/catalog.js';
import { MID, PROFILE, assertContract, approved, mockRequest } from './harness.js';

export const COVERED_OP_IDS: string[] = [
  'catalog.searchCatalogItems.2022-04-01',
  'catalog.getCatalogItem.2022-04-01',
];

export function defineContractTests() {
  describe('catalog http contract', () => {
    it('search -> GET /catalog/2022-04-01/items', async () => {
      const request = mockRequest();
      const svc = new CatalogService({ request } as any);
      await svc.search('ATVPDKIKX0DER', {});
      assertContract(request, 'catalog.searchCatalogItems.2022-04-01', '/catalog/2022-04-01/items');
    });
    it('get -> GET /catalog/2022-04-01/items/{asin}', async () => {
      const request = mockRequest();
      const svc = new CatalogService({ request } as any);
      await svc.get(MID, 'ASIN1');
      assertContract(request, 'catalog.getCatalogItem.2022-04-01', '/catalog/2022-04-01/items/ASIN1');
    });
  });
}
