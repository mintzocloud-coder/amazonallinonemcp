import { describe, it, vi } from 'vitest';
import { SellersService } from '../../src/domains/sellers.js';
import { MID, PROFILE, assertContract, approved, mockRequest } from './harness.js';

export const COVERED_OP_IDS: string[] = [
  'sellers.getMarketplaceParticipations',
  'sellers.getAccount',
];

export function defineContractTests() {
  describe('sellers http contract', () => {
    it('getMarketplaceParticipations -> GET /sellers/v1/marketplaceParticipations', async () => {
      const request = mockRequest();
      const svc = new SellersService({ request } as any);
      await svc.getMarketplaceParticipations('ATVPDKIKX0DER');
      assertContract(request, 'sellers.getMarketplaceParticipations', '/sellers/v1/marketplaceParticipations');
    });
    it('getAccount -> GET /sellers/v1/account', async () => {
      const request = mockRequest();
      const svc = new SellersService({ request } as any);
      await svc.getAccount('ATVPDKIKX0DER');
      assertContract(request, 'sellers.getAccount', '/sellers/v1/account');
    });
  });
}
