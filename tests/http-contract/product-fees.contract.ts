import { describe, it, vi } from 'vitest';
import { ProductFeesService } from '../../src/domains/product-fees.js';
import { MID, PROFILE, assertContract, approved, mockRequest } from './harness.js';

export const COVERED_OP_IDS: string[] = [
  'fees.getMyFeesEstimateForSKU.v0',
  'fees.getMyFeesEstimateForASIN.v0',
  'fees.getMyFeesEstimate.v0',
];

export function defineContractTests() {
  describe('product-fees http contract', () => {
    it('forSku -> POST /products/fees/v0/listings/{sku}/feesEstimate', async () => {
      const request = mockRequest();
      const svc = new ProductFeesService({ request } as any);
      await svc.forSku('ATVPDKIKX0DER', 'SKU1', {} as any);
      assertContract(request, 'fees.getMyFeesEstimateForSKU.v0', '/products/fees/v0/listings/SKU1/feesEstimate');
    });
    it('forAsin -> POST /products/fees/v0/items/{asin}/feesEstimate', async () => {
      const request = mockRequest();
      const svc = new ProductFeesService({ request } as any);
      await svc.forAsin('ATVPDKIKX0DER', 'ASIN1', {} as any);
      assertContract(request, 'fees.getMyFeesEstimateForASIN.v0', '/products/fees/v0/items/ASIN1/feesEstimate');
    });
    it('batch -> POST /products/fees/v0/feesEstimate', async () => {
      const request = mockRequest();
      const svc = new ProductFeesService({ request } as any);
      await svc.batch('ATVPDKIKX0DER', {} as any);
      assertContract(request, 'fees.getMyFeesEstimate.v0', '/products/fees/v0/feesEstimate');
    });
  });
}
