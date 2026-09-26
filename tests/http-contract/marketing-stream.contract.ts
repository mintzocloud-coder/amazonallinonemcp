import { describe, it, vi } from 'vitest';
import { MarketingStreamService } from '../../src/ads/marketing-stream.js';
import { MID, PROFILE, assertContract, approved, mockRequest } from './harness.js';

export const COVERED_OP_IDS: string[] = [
  'ads.streams.createSubscription', // covered by tests/ads-marketing-stream.test.ts
  'ads.streams.listSubscriptions',
  'ads.streams.getSubscription',
  'ads.streams.updateSubscription', // covered by tests/ads-marketing-stream.test.ts
];

export function defineContractTests() {
  describe('marketing-stream http contract', () => {
    it('listSubscriptions -> GET /streams/subscriptions', async () => {
      const request = mockRequest();
      const svc = new MarketingStreamService({ request } as any);
      await svc.listSubscriptions('PROFILE1');
      assertContract(request, 'ads.streams.listSubscriptions', '/streams/subscriptions');
    });
    it('getSubscription -> GET /streams/subscriptions/{subscriptionId}', async () => {
      const request = mockRequest();
      const svc = new MarketingStreamService({ request } as any);
      await svc.getSubscription('PROFILE1', 'SUBSCRIPTION1');
      assertContract(request, 'ads.streams.getSubscription', '/streams/subscriptions/SUBSCRIPTION1');
    });
  });
}
