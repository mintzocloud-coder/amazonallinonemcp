import { describe, it, vi } from 'vitest';
import { ReplenishmentService } from '../../src/domains/replenishment.js';
import { MID, PROFILE, assertContract, approved, mockRequest } from './harness.js';

export const COVERED_OP_IDS: string[] = [
  'replenishment.listOfferMetrics.2022-11-07',
  'replenishment.getSellingPartnerMetrics.2022-11-07',
  'replenishment.listOffers.2022-11-07', // covered by tests/engagement-new-tools.test.ts
];

export function defineContractTests() {
  describe('replenishment http contract', () => {
    it('listOfferMetrics -> POST /replenishment/2022-11-07/offers/metrics/search', async () => {
      const request = mockRequest();
      const svc = new ReplenishmentService({ request } as any);
      await svc.listOfferMetrics('ATVPDKIKX0DER', {} as any);
      assertContract(request, 'replenishment.listOfferMetrics.2022-11-07', '/replenishment/2022-11-07/offers/metrics/search');
    });
    it('getSellingPartnerMetrics -> POST /replenishment/2022-11-07/sellingPartners/metrics/search', async () => {
      const request = mockRequest();
      const svc = new ReplenishmentService({ request } as any);
      await svc.getSellingPartnerMetrics('ATVPDKIKX0DER', {} as any);
      assertContract(request, 'replenishment.getSellingPartnerMetrics.2022-11-07', '/replenishment/2022-11-07/sellingPartners/metrics/search');
    });
  });
}
