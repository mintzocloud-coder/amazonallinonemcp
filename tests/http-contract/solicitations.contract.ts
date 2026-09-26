import { describe, it, vi } from 'vitest';
import { SolicitationsService } from '../../src/domains/solicitations.js';
import { MID, PROFILE, assertContract, approved, mockRequest } from './harness.js';

export const COVERED_OP_IDS: string[] = [
  'solicitations.getSolicitationActionsForOrder.v1',
];

export function defineContractTests() {
  describe('solicitations http contract', () => {
    it('getActionsForOrder -> GET /solicitations/v1/orders/{amazonOrderId}', async () => {
      const request = mockRequest();
      const svc = new SolicitationsService({ request } as any);
      await svc.getActionsForOrder('ATVPDKIKX0DER', 'AMAZONORDER1');
      assertContract(request, 'solicitations.getSolicitationActionsForOrder.v1', '/solicitations/v1/orders/AMAZONORDER1');
    });
  });
}
