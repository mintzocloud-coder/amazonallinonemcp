import { describe, it, vi } from 'vitest';
import { FbaInboundEligibilityService } from '../../src/domains/fba-inbound-eligibility.js';
import { MID, PROFILE, assertContract, approved, mockRequest } from './harness.js';

export const COVERED_OP_IDS: string[] = [
  'fbaInboundEligibility.getItemEligibilityPreview.v1',
];

export function defineContractTests() {
  describe('fba-inbound-eligibility http contract', () => {
    it('getItemEligibilityPreview -> GET /fba/inbound/v1/eligibility/itemPreview', async () => {
      const request = mockRequest();
      const svc = new FbaInboundEligibilityService({ request } as any);
      await svc.getItemEligibilityPreview('ATVPDKIKX0DER', {asin:'x',program:'INBOUND'});
      assertContract(request, 'fbaInboundEligibility.getItemEligibilityPreview.v1', '/fba/inbound/v1/eligibility/itemPreview');
    });
  });
}
