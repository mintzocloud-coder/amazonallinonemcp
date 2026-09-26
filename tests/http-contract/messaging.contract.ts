import { describe, expect, it, vi } from 'vitest';
import { MessagingService } from '../../src/domains/messaging.js';
import { MID, PROFILE, assertContract, approved, mockRequest } from './harness.js';

export const COVERED_OP_IDS: string[] = [
  'messaging.getMessagingActionsForOrder.v1',
  'messaging.getMessagingOrderAttributes.v1',
];

export function defineContractTests() {
  describe('messaging http contract', () => {
    it('getActionsForOrder -> GET /messaging/v1/orders/{amazonOrderId}', async () => {
      const request = mockRequest();
      const svc = new MessagingService({ request } as any);
      await svc.getActionsForOrder('ATVPDKIKX0DER', 'AMAZONORDER1');
      assertContract(request, 'messaging.getMessagingActionsForOrder.v1', '/messaging/v1/orders/AMAZONORDER1');
    });
    it('getOrderAttributes -> GET /messaging/v1/orders/{amazonOrderId}/attributes', async () => {
      const request = mockRequest();
      const svc = new MessagingService({ request } as any);
      await svc.getOrderAttributes('ATVPDKIKX0DER', 'AMAZONORDER1');
      assertContract(request, 'messaging.getMessagingOrderAttributes.v1', '/messaging/v1/orders/AMAZONORDER1/attributes');
    });

    // Reviewed dynamic exception: the operation id/path are built at runtime
    // from an action URL that Amazon itself advertised for the order
    // (executeAdvertisedAction rejects any path Amazon did not advertise).
    // There is no fixed endpoint to pin in EXPECTED_CONTRACTS; this test pins
    // the safety behavior instead: method POST + the exact advertised path.
    it('executeAdvertisedAction posts to the Amazon-advertised action path', async () => {
      const pathname = '/messaging/v1/orders/ORDER1/messages/confirmOrder';
      const request = vi.fn()
        .mockResolvedValueOnce({ actions: [{ href: pathname }] })
        .mockResolvedValueOnce({});
      const svc = new MessagingService({ request } as any);
      await approved('executeAdvertisedAction', () =>
        (svc as unknown as {
          executeAdvertisedAction: (m: string, p: string, b: unknown, a: boolean) => Promise<unknown>;
        }).executeAdvertisedAction(MID, pathname, {}, true)
      );
      const [op] = request.mock.calls[1] as Array<{ id: string; method: string; path: string }>;
      expect(op.id).toBe('messaging.executeAllowedAction.confirmOrder.v1');
      expect(op.method).toBe('POST');
      expect(op.path).toBe(pathname);
    });
  });
}
