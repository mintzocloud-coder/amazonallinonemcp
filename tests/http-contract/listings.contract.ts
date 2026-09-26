import { describe, it, vi } from 'vitest';
import { ListingsService } from '../../src/domains/listings.js';
import { MID, assertContract, approved, mockRequest } from './harness.js';

// Hand-written: path templates include {sellerId}, which comes from the
// service constructor rather than the method parameters.
export const COVERED_OP_IDS: string[] = [
  'listings.getListingsItem.2021-08-01',
  'listings.searchListingsItems.2021-08-01',
  'listings.patchListingsItem.2021-08-01',
  'listings.putListingsItem.2021-08-01',
  'listings.deleteListingsItem.2021-08-01',
];

export function defineContractTests() {
  describe('listings http contract', () => {
    it('get -> GET /listings/2021-08-01/items/{sellerId}/{sku}', async () => {
      const request = mockRequest();
      const svc = new ListingsService({ request } as any, 'SELLER1');
      await svc.get(MID, 'SKU1');
      assertContract(request, 'listings.getListingsItem.2021-08-01', '/listings/2021-08-01/items/SELLER1/SKU1');
    });

    it('search -> GET /listings/2021-08-01/items/{sellerId}', async () => {
      const request = mockRequest();
      const svc = new ListingsService({ request } as any, 'SELLER1');
      await svc.search(MID);
      assertContract(request, 'listings.searchListingsItems.2021-08-01', '/listings/2021-08-01/items/SELLER1');
    });

    it('patch -> PATCH /listings/2021-08-01/items/{sellerId}/{sku}', async () => {
      const request = mockRequest();
      const svc = new ListingsService({ request } as any, 'SELLER1');
      await approved('patch', () => svc.patch(MID, 'SKU1', {productType:'PRODUCT_TYPE1',patches:[]}));
      assertContract(request, 'listings.patchListingsItem.2021-08-01', '/listings/2021-08-01/items/SELLER1/SKU1');
    });

    it('put -> PUT /listings/2021-08-01/items/{sellerId}/{sku}', async () => {
      const request = mockRequest();
      const svc = new ListingsService({ request } as any, 'SELLER1');
      await approved('put', () => svc.put(MID, 'SKU1', {productType:'PRODUCT_TYPE1',attributes:{}}));
      assertContract(request, 'listings.putListingsItem.2021-08-01', '/listings/2021-08-01/items/SELLER1/SKU1');
    });

    it('delete -> DELETE /listings/2021-08-01/items/{sellerId}/{sku}', async () => {
      const request = mockRequest();
      const svc = new ListingsService({ request } as any, 'SELLER1');
      await approved('delete', () => svc.delete(MID, 'SKU1'));
      assertContract(request, 'listings.deleteListingsItem.2021-08-01', '/listings/2021-08-01/items/SELLER1/SKU1');
    });

  });
}
