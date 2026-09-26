import { afterEach, describe, expect, it, vi } from 'vitest';
import { AmazonClient } from '../src/core/amazon-client.js';
import type { RateLimiter } from '../src/core/rate-limiter.js';
import { OrdersV2026 } from '../src/domains/orders-v2026.js';
import { CatalogService } from '../src/domains/catalog.js';
import { PricingService } from '../src/domains/pricing.js';

const tokenProvider = {
  async getAccessToken() { return 'token'; },
  clear() {}
};

// Rate-limiting is covered by rate-limiter.test.ts; these param-wiring
// tests bypass the shared (process-wide) limiter so they stay fast.
const noOpLimiter: RateLimiter = {
  async acquire() {},
  observe() {}
};

function makeClient() {
  return new AmazonClient(tokenProvider, noOpLimiter);
}

function stubFetch(body: unknown = { ok: true }) {
  const calls: Array<{ url: string; init?: RequestInit }> = [];
  const fetchMock = vi.fn(async (input: unknown, init?: RequestInit) => {
    calls.push({ url: String(input), init });
    return new Response(JSON.stringify(body), {
      status: 200,
      headers: { 'content-type': 'application/json' }
    });
  });
  vi.stubGlobal('fetch', fetchMock);
  return { calls, fetchMock };
}

function queryOf(url: string) {
  return new URL(url).searchParams;
}

function bodyOf(init?: RequestInit) {
  return JSON.parse(String(init?.body));
}

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('orders v2026 widened params', () => {
  it('search passes fulfillmentStatuses, fulfilledBy and FULFILLMENT_ORDERS as comma-joined query params', async () => {
    const { calls } = stubFetch();
    const orders = new OrdersV2026(makeClient());

    await orders.search('ATVPDKIKX0DER', {
      createdAfter: '2026-09-01T00:00:00Z',
      fulfillmentStatuses: ['Shipped', 'Unshipped'],
      fulfilledBy: ['Amazon', 'Merchant'],
      includedData: ['BUYER', 'FULFILLMENT_ORDERS']
    });

    const q = queryOf(calls[0].url);
    expect(q.get('fulfillmentStatuses')).toBe('Shipped,Unshipped');
    expect(q.get('fulfilledBy')).toBe('Amazon,Merchant');
    expect(q.get('includedData')).toBe('BUYER,FULFILLMENT_ORDERS');
    expect(calls[0].url).toContain('/orders/2026-01-01/orders');
  });

  it('search stays backward compatible when the new params are omitted', async () => {
    const { calls } = stubFetch();
    const orders = new OrdersV2026(makeClient());

    await orders.search('ATVPDKIKX0DER', { createdAfter: '2026-09-01T00:00:00Z' });

    const q = queryOf(calls[0].url);
    expect(q.has('fulfillmentStatuses')).toBe(false);
    expect(q.has('fulfilledBy')).toBe(false);
    expect(q.has('includedData')).toBe(false);
    expect(q.get('createdAfter')).toBe('2026-09-01T00:00:00Z');
  });

  it('get passes FULFILLMENT_ORDERS through includedData', async () => {
    const { calls } = stubFetch();
    const orders = new OrdersV2026(makeClient());

    await orders.get('ATVPDKIKX0DER', '111-2222222-3333333', ['PAYMENT', 'FULFILLMENT_ORDERS']);

    const q = queryOf(calls[0].url);
    expect(q.get('includedData')).toBe('PAYMENT,FULFILLMENT_ORDERS');
    expect(calls[0].url).toContain('/orders/2026-01-01/orders/111-2222222-3333333');
  });
});

describe('catalog widened params', () => {
  it('search defaults to lightweight summaries and passes locale, pageSize, brandNames, classificationIds', async () => {
    const { calls } = stubFetch();
    const catalog = new CatalogService(makeClient());

    await catalog.search('ATVPDKIKX0DER', {
      keywords: 'garba dandiya',
      locale: 'en_US',
      pageSize: 10,
      brandNames: ['Acme'],
      classificationIds: ['123']
    });

    const q = queryOf(calls[0].url);
    expect(q.get('includedData')).toBe('summaries');
    expect(q.get('locale')).toBe('en_US');
    expect(q.get('pageSize')).toBe('10');
    expect(q.get('brandNames')).toBe('Acme');
    expect(q.get('classificationIds')).toBe('123');
    expect(q.get('keywords')).toBe('garba dandiya');
  });

  it('search honors an explicit includedData override for full detail', async () => {
    const { calls } = stubFetch();
    const catalog = new CatalogService(makeClient());

    await catalog.search('ATVPDKIKX0DER', {
      keywords: 'diya',
      includedData: ['attributes', 'images']
    });

    expect(queryOf(calls[0].url).get('includedData')).toBe('attributes,images');
  });

  it('search omits optional params when not provided', async () => {
    const { calls } = stubFetch();
    const catalog = new CatalogService(makeClient());

    await catalog.search('ATVPDKIKX0DER', { keywords: 'diya' });

    const q = queryOf(calls[0].url);
    expect(q.has('locale')).toBe(false);
    expect(q.has('pageSize')).toBe(false);
    expect(q.has('brandNames')).toBe(false);
    expect(q.has('classificationIds')).toBe(false);
  });

  it('get passes includedData and locale, defaulting to the full dataset list', async () => {
    const { calls } = stubFetch();
    const catalog = new CatalogService(makeClient());

    await catalog.get('ATVPDKIKX0DER', 'B0EXAMPLE');

    let q = queryOf(calls[0].url);
    expect(q.get('includedData')).toBe(
      'attributes,images,productTypes,relationships,salesRanks,summaries'
    );
    expect(q.has('locale')).toBe(false);

    calls.length = 0;
    await catalog.get('ATVPDKIKX0DER', 'B0EXAMPLE', {
      includedData: ['attributes', 'images'],
      locale: 'hi_IN'
    });

    q = queryOf(calls[0].url);
    expect(q.get('includedData')).toBe('attributes,images');
    expect(q.get('locale')).toBe('hi_IN');
  });
});

describe('pricing widened params', () => {
  it('competitiveSummary accepts the similarItems dataset', async () => {
    const { calls } = stubFetch();
    const pricing = new PricingService(makeClient());

    await pricing.competitiveSummary('ATVPDKIKX0DER', ['B0EXAMPLE'], [
      'featuredBuyingOptions',
      'similarItems'
    ]);

    const body = bodyOf(calls[0].init);
    expect(calls[0].url).toContain(
      '/batches/products/pricing/2022-05-01/items/competitiveSummary'
    );
    expect(body.requests).toHaveLength(1);
    expect(body.requests[0].includedData).toEqual([
      'featuredBuyingOptions',
      'similarItems'
    ]);
    expect(body.requests[0].asin).toBe('B0EXAMPLE');
  });

  it('competitiveSummary keeps the default datasets when includedData is omitted', async () => {
    const { calls } = stubFetch();
    const pricing = new PricingService(makeClient());

    await pricing.competitiveSummary('ATVPDKIKX0DER', ['B0EXAMPLE']);

    const body = bodyOf(calls[0].init);
    expect(body.requests[0].includedData).toEqual([
      'featuredBuyingOptions',
      'referencePrices',
      'lowestPricedOffers'
    ]);
  });

  it('featuredOfferExpectedPrice batches up to 40 SKUs with the FOEP batch path', async () => {
    const { calls } = stubFetch();
    const pricing = new PricingService(makeClient());

    await pricing.featuredOfferExpectedPrice('ATVPDKIKX0DER', [
      { sku: 'SKU-1' },
      {
        sku: 'SKU-2',
        segment: {
          segmentDetails: {
            sampleLocation: {
              postalCode: { countryCode: 'IN', value: '395007' }
            }
          }
        }
      }
    ]);

    expect(calls[0].init?.method).toBe('POST');
    expect(calls[0].url).toContain(
      '/batches/products/pricing/2022-05-01/offer/featuredOfferExpectedPrice'
    );
    const body = bodyOf(calls[0].init);
    expect(body.requests).toHaveLength(2);
    expect(body.requests[0].sku).toBe('SKU-1');
    expect(body.requests[0].marketplaceId).toBe('ATVPDKIKX0DER');
    expect(body.requests[1].segment.segmentDetails.sampleLocation.postalCode).toEqual({
      countryCode: 'IN',
      value: '395007'
    });
  });

  it('featuredOfferExpectedPrice caps batches at 40 items', async () => {
    const { calls } = stubFetch();
    const pricing = new PricingService(makeClient());

    await pricing.featuredOfferExpectedPrice(
      'ATVPDKIKX0DER',
      Array.from({ length: 45 }, (_, i) => ({ sku: `SKU-${i}` }))
    );

    expect(bodyOf(calls[0].init).requests).toHaveLength(40);
  });
});
