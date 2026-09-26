import { describe, it, vi } from 'vitest';
import { ListingRestrictionsService } from '../../src/domains/listing-restrictions.js';
import { MID, PROFILE, assertContract, approved, mockRequest } from './harness.js';

export const COVERED_OP_IDS: string[] = [
  'listings.getListingsRestrictions.2021-08-01',
];

export function defineContractTests() {
  describe('listing-restrictions http contract', () => {
    it('get -> GET /listings/2021-08-01/restrictions', async () => {
      const request = mockRequest();
      const svc = new ListingRestrictionsService({ request } as any, 'SELLER1');
      await svc.get('ATVPDKIKX0DER', {asin:'x'});
      assertContract(request, 'listings.getListingsRestrictions.2021-08-01', '/listings/2021-08-01/restrictions');
    });
  });
}
