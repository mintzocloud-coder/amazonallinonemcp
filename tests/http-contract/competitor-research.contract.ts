import { describe, expect, it, vi } from 'vitest';
import { CompetitorResearchService } from '../../src/domains/competitor-research.js';
import { CompetitorHistoryStore } from '../../src/domains/competitor-history.js';
import { MID, assertContract, mockRequest } from './harness.js';

export const COVERED_OP_IDS: string[] = [
  'pricing.getItemOffers.v0',
  'pricing.getItemOffersBatch.v0',
];

const ASIN = 'B0EXAMPLE1';

function service(request: ReturnType<typeof mockRequest>) {
  const client = { request } as any;
  return new CompetitorResearchService(
    client,
    { get: vi.fn() } as any,
    { competitiveSummary: vi.fn() } as any,
    { start: vi.fn() } as any,
    { create: vi.fn() } as any,
    { record: vi.fn(), history: vi.fn(), trackedAsins: vi.fn() } as any,
    'SELLER1'
  );
}

export function defineContractTests() {
  describe('competitor-research http contract', () => {
    it('itemOffers -> GET /products/pricing/v0/items/{asin}/offers with MarketplaceId + ItemCondition', async () => {
      const request = mockRequest();
      const svc = service(request);
      await svc.itemOffers(MID, ASIN, { itemCondition: 'New' });
      assertContract(request, 'pricing.getItemOffers.v0', `/products/pricing/v0/items/${ASIN}/offers`);
      const call = request.mock.calls[0] as any[];
      expect(call[2]).toMatchObject({
        query: { MarketplaceId: MID, ItemCondition: 'New', CustomerType: undefined }
      });
    });

    it('itemOffersBatch -> POST /batches/products/pricing/v0/itemOffers with 1..20 requests', async () => {
      const request = mockRequest();
      const svc = service(request);
      await svc.itemOffersBatch(MID, [ASIN, 'B0EXAMPLE2'], { itemCondition: 'New', customerType: 'Consumer' });
      assertContract(request, 'pricing.getItemOffersBatch.v0', '/batches/products/pricing/v0/itemOffers');
      const call = request.mock.calls[0] as any[];
      const body = call[2].body;
      expect(body.requests).toHaveLength(2);
      expect(body.requests[0]).toEqual({
        uri: `/products/pricing/v0/items/${ASIN}/offers`,
        method: 'GET',
        MarketplaceId: MID,
        ItemCondition: 'New',
        CustomerType: 'Consumer'
      });
    });

    it('itemOffersBatch caps at 20 ASINs per the official request limit', async () => {
      const request = mockRequest();
      const svc = service(request);
      const asins = Array.from({ length: 25 }, (_, i) => `B0EX${String(i).padStart(5, '0')}`);
      await svc.itemOffersBatch(MID, asins, { itemCondition: 'New' });
      const call = request.mock.calls[0] as any[];
      expect(call[2].body.requests).toHaveLength(20);
    });

    it('recordSnapshot fans out to BSR + Featured Offer + offers and records into the seller history', async () => {
      const request = mockRequest();
      const record = vi.fn();
      const history = { record, history: vi.fn(), trackedAsins: vi.fn() } as any;
      const catalogGet = vi.fn().mockResolvedValue({
        payload: { salesRanks: [{ rank: 123, classificationId: 'books', displayGroupRank: 123, title: 'Books' }] }
      });
      const competitiveSummary = vi.fn().mockResolvedValue({
        responses: [{ body: { payload: { featuredBuyingOptions: [{ segmentPrices: [{ price: { amount: 19.99, currencyCode: 'USD' } }] }] } } }]
      });
      const client = { request } as any;
      const svc = new CompetitorResearchService(
        client,
        { get: catalogGet } as any,
        { competitiveSummary } as any,
        { start: vi.fn() } as any,
        { create: vi.fn() } as any,
        history,
        'SELLER1'
      );
      await svc.recordSnapshot(MID, ASIN);
      expect(catalogGet).toHaveBeenCalledWith(MID, ASIN, { includedData: ['salesRanks', 'summaries'] });
      expect(competitiveSummary).toHaveBeenCalled();
      assertContract(request, 'pricing.getItemOffers.v0', `/products/pricing/v0/items/${ASIN}/offers`);
      expect(record).toHaveBeenCalledTimes(1);
      const recorded = record.mock.calls[0][0];
      expect(recorded.asin).toBe(ASIN);
      expect(recorded.marketplaceId).toBe(MID);
      expect(recorded.data.bsrRanks).toEqual([
        { rank: 123, classificationId: 'books', displayGroupRank: 123, title: 'Books' }
      ]);
      expect(recorded.data.featuredOffer).toEqual({ price: 19.99, currencyCode: 'USD' });
      expect(recorded.data.raw).toBeDefined();
    });
  });
}
