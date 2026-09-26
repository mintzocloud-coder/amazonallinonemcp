import { describe, it, vi } from 'vitest';
import { ProductTypesService } from '../../src/domains/product-types.js';
import { MID, PROFILE, assertContract, approved, mockRequest } from './harness.js';

export const COVERED_OP_IDS: string[] = [
  'definitions.searchDefinitionsProductTypes',
  'definitions.getDefinitionsProductType',
];

export function defineContractTests() {
  describe('product-types http contract', () => {
    it('search -> GET /definitions/2020-09-01/productTypes', async () => {
      const request = mockRequest();
      const svc = new ProductTypesService({ request } as any, 'SELLER1');
      await svc.search('ATVPDKIKX0DER', {});
      assertContract(request, 'definitions.searchDefinitionsProductTypes', '/definitions/2020-09-01/productTypes');
    });
    it('get -> GET /definitions/2020-09-01/productTypes/{productType}', async () => {
      const request = mockRequest();
      const svc = new ProductTypesService({ request } as any, 'SELLER1');
      await svc.get(MID, 'PRODUCT_TYPE1');
      assertContract(request, 'definitions.getDefinitionsProductType', '/definitions/2020-09-01/productTypes/PRODUCT_TYPE1');
    });
  });
}
