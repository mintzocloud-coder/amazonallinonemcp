import { describe, it, vi } from 'vitest';
import { SalesService } from '../../src/domains/sales.js';
import { MID, PROFILE, assertContract, approved, mockRequest } from './harness.js';

export const COVERED_OP_IDS: string[] = [
  'sales.getOrderMetrics.v1',
];

export function defineContractTests() {
  describe('sales http contract', () => {
    it('getOrderMetrics -> GET /sales/v1/orderMetrics', async () => {
      const request = mockRequest();
      const svc = new SalesService({ request } as any);
      await svc.getOrderMetrics('ATVPDKIKX0DER', {start:'x',end:'x',granularity:'Hour'});
      assertContract(request, 'sales.getOrderMetrics.v1', '/sales/v1/orderMetrics');
    });
  });
}
