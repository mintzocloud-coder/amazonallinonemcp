import { describe, it, vi } from 'vitest';
import { FulfillmentOutboundService } from '../../src/domains/fulfillment-outbound.js';
import { MID, PROFILE, assertContract, approved, mockRequest } from './harness.js';

export const COVERED_OP_IDS: string[] = [
  'fulfillmentOutbound.getOrderPreview.2026-07-04', // covered by tests/fulfillment-outbound-safety.test.ts
  'fulfillmentOutbound.getOffers.2026-07-04', // covered by tests/logistics-supply-fulfillment-coverage.test.ts
  'fulfillmentOutbound.listOrders.2026-07-04',
  'fulfillmentOutbound.createOrder.2026-07-04', // covered by tests/fulfillment-outbound-safety.test.ts
  'fulfillmentOutbound.getShipmentTracking.2026-01-30', // covered by tests/fulfillment-outbound-safety.test.ts
  'fulfillmentOutbound.createFulfillmentReturn.2020-07-01',
  'fulfillmentOutbound.getOrder.2026-07-04',
];

export function defineContractTests() {
  describe('fulfillment-outbound http contract', () => {
    it('list -> GET /fulfillment/outbound/2026-07-04/orders', async () => {
      const request = mockRequest();
      const svc = new FulfillmentOutboundService({ request } as any);
      await svc.list('ATVPDKIKX0DER', 'UPDATEDAFTER1');
      assertContract(request, 'fulfillmentOutbound.listOrders.2026-07-04', '/fulfillment/outbound/2026-07-04/orders');
    });
    it('createReturn -> PUT /fba/outbound/2020-07-01/fulfillmentOrders/{id}/return', async () => {
      const request = mockRequest();
      const svc = new FulfillmentOutboundService({ request } as any);
      await approved('createReturn', () => svc.createReturn('ATVPDKIKX0DER', 'ID1', {} as any));
      assertContract(request, 'fulfillmentOutbound.createFulfillmentReturn.2020-07-01', '/fba/outbound/2020-07-01/fulfillmentOrders/ID1/return');
    });
    it('get -> GET /fulfillment/outbound/2026-07-04/orders/{orderId}', async () => {
      const request = mockRequest();
      const svc = new FulfillmentOutboundService({ request } as any);
      await svc.get(MID, 'ORDER1');
      assertContract(request, 'fulfillmentOutbound.getOrder.2026-07-04', '/fulfillment/outbound/2026-07-04/orders/ORDER1');
    });
  });
}
