import { describe, it, vi } from 'vitest';
import { OrdersV2026 } from '../../src/domains/orders-v2026.js';
import { MID, PROFILE, assertContract, approved, mockRequest } from './harness.js';

export const COVERED_OP_IDS: string[] = [
  'orders.searchOrders.v2026-01-01',
  'orders.getOrder.v2026-01-01',
];

export function defineContractTests() {
  describe('orders-v2026 http contract', () => {
    it('search -> GET /orders/2026-01-01/orders', async () => {
      const request = mockRequest();
      const svc = new OrdersV2026({ request } as any);
      await svc.search('ATVPDKIKX0DER', {});
      assertContract(request, 'orders.searchOrders.v2026-01-01', '/orders/2026-01-01/orders');
    });
    it('get -> GET /orders/2026-01-01/orders/{orderId}', async () => {
      const request = mockRequest();
      const svc = new OrdersV2026({ request } as any);
      await svc.get(MID, 'ORDER1');
      assertContract(request, 'orders.getOrder.v2026-01-01', '/orders/2026-01-01/orders/ORDER1');
    });
  });
}
