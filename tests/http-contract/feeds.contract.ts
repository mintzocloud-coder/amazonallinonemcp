import { describe, it, vi } from 'vitest';
import { ListingsFeedService } from '../../src/domains/feeds.js';
import { MID, PROFILE, assertContract, approved, mockRequest } from './harness.js';

export const COVERED_OP_IDS: string[] = [
  'feeds.getFeeds',
  'feeds.createFeedDocument', // covered by tests/finance-wallet-transfers.test.ts
  'feeds.createFeed', // covered by tests/finance-wallet-transfers.test.ts
  'feeds.getFeed',
  'feeds.cancelFeed',
  'feeds.getFeedDocument',
  'feeds.createFeedDocument', // covered by tests/finance-wallet-transfers.test.ts
  'feeds.createFeed', // covered by tests/finance-wallet-transfers.test.ts
];

export function defineContractTests() {
  describe('feeds http contract', () => {
    it('list -> GET /feeds/2021-06-30/feeds', async () => {
      const request = mockRequest();
      const svc = new ListingsFeedService({ request } as any);
      await svc.list('ATVPDKIKX0DER');
      assertContract(request, 'feeds.getFeeds', '/feeds/2021-06-30/feeds');
    });
    it('getFeed -> GET /feeds/2021-06-30/feeds/{feedId}', async () => {
      const request = mockRequest();
      const svc = new ListingsFeedService({ request } as any);
      await svc.getFeed('ATVPDKIKX0DER', 'FEED1');
      assertContract(request, 'feeds.getFeed', '/feeds/2021-06-30/feeds/FEED1');
    });
    it('cancel -> DELETE /feeds/2021-06-30/feeds/{feedId}', async () => {
      const request = mockRequest();
      const svc = new ListingsFeedService({ request } as any);
      await approved('cancel', () => svc.cancel('ATVPDKIKX0DER', 'FEED1'));
      assertContract(request, 'feeds.cancelFeed', '/feeds/2021-06-30/feeds/FEED1');
    });
    it('getFeedDocument -> GET /feeds/2021-06-30/documents/{documentId}', async () => {
      const request = mockRequest();
      const svc = new ListingsFeedService({ request } as any);
      await svc.getFeedDocument('ATVPDKIKX0DER', 'DOCUMENT1');
      assertContract(request, 'feeds.getFeedDocument', '/feeds/2021-06-30/documents/DOCUMENT1');
    });
  });
}
