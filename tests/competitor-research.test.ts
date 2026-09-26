import { describe, expect, it, vi, beforeEach, afterEach } from 'vitest';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { CompetitorHistoryStore } from '../src/domains/competitor-history.js';
import { CompetitorResearchService } from '../src/domains/competitor-research.js';

const MID = 'ATVPDKIKX0DER';
const ASIN = 'B0EXAMPLE1';

function makeService(overrides: Record<string, any> = {}) {
  const client = { request: vi.fn().mockResolvedValue({}) } as any;
  const history = new CompetitorHistoryStore('SELLER1', process.env.COMPETITOR_HISTORY_PATH);
  const svc = new CompetitorResearchService(
    client,
    overrides.catalog ?? { get: vi.fn().mockResolvedValue({}) },
    overrides.pricing ?? { competitiveSummary: vi.fn().mockResolvedValue({}) },
    overrides.reports ?? { start: vi.fn().mockResolvedValue({ reportId: 'R1' }) },
    overrides.notifications ?? { create: vi.fn().mockResolvedValue({ subscriptionId: 'S1' }) },
    overrides.history ?? history,
    'SELLER1'
  );
  return { svc, client, history };
}

describe('CompetitorHistoryStore tenant isolation', () => {
  let dir: string;
  let savedEnv: string | undefined;

  beforeEach(() => {
    dir = mkdtempSync(join(tmpdir(), 'comp-hist-'));
    savedEnv = process.env.COMPETITOR_HISTORY_PATH;
    process.env.COMPETITOR_HISTORY_PATH = join(dir, 'history.json');
  });

  afterEach(() => {
    if (savedEnv === undefined) delete process.env.COMPETITOR_HISTORY_PATH;
    else process.env.COMPETITOR_HISTORY_PATH = savedEnv;
    rmSync(dir, { recursive: true, force: true });
  });

  it('records and reads back snapshots with extracted signals', async () => {
    const store = new CompetitorHistoryStore('SELLER1', join(dir, 'history.json'));
    const snap = await store.record({
      asin: ASIN,
      marketplaceId: MID,
      data: { bsrRanks: [{ rank: 42 }], featuredOffer: null, offerCount: 7, raw: { a: 1 } },
      source: 'manual'
    });
    expect(snap.asin).toBe(ASIN);
    expect(snap.data.offerCount).toBe(7);
    expect(typeof snap.capturedAt).toBe('string');
    const list = await store.history(ASIN, MID);
    expect(list).toHaveLength(1);
    expect(list[0].id).toBe(snap.id);
  });

  it('keeps two sellers in separate stores (no cross-tenant data lake)', async () => {
    const a = new CompetitorHistoryStore('SELLER-A', join(dir, 'a.json'));
    const b = new CompetitorHistoryStore('SELLER-B', join(dir, 'b.json'));
    expect(a.path).not.toBe(b.path);
    await a.record({ asin: ASIN, marketplaceId: MID, data: { bsrRanks: [], featuredOffer: null, offerCount: 3, raw: {} }, source: 'manual' });
    expect((await b.history(ASIN, MID))).toHaveLength(0);
    expect((await b.trackedAsins())).toHaveLength(0);
    const reloaded = new CompetitorHistoryStore('SELLER-A', join(dir, 'a.json'));
    expect((await reloaded.history(ASIN, MID))).toHaveLength(1);
  });

  it('filters by since/until and limit', async () => {
    const store = new CompetitorHistoryStore('SELLER1', join(dir, 'history.json'));
    const base = Date.now();
    for (let i = 0; i < 3; i++) {
      await store.record({
        asin: ASIN,
        marketplaceId: MID,
        data: { bsrRanks: [], featuredOffer: null, offerCount: i, raw: {} },
        source: 'manual'
      });
    }
    const future = new Date(base + 60_000).toISOString();
    expect((await store.history(ASIN, MID, { since: future }))).toHaveLength(0);
    const limited = await store.history(ASIN, MID, { limit: 2 });
    expect(limited).toHaveLength(2);
    expect(limited[0].data.offerCount).toBe(2);
    expect(limited[1].data.offerCount).toBe(1);
  });

  it('trackedAsins reports snapshot counts and first/last capture', async () => {
    const store = new CompetitorHistoryStore('SELLER1', join(dir, 'history.json'));
    await store.record({ asin: ASIN, marketplaceId: MID, data: { bsrRanks: [], featuredOffer: null, offerCount: 1, raw: {} }, source: 'manual' });
    await store.record({ asin: ASIN, marketplaceId: MID, data: { bsrRanks: [], featuredOffer: null, offerCount: 2, raw: {} }, source: 'scheduled' });
    const tracked = await store.trackedAsins();
    expect(tracked).toHaveLength(1);
    expect(tracked[0].asin).toBe(ASIN);
    expect(tracked[0].snapshotCount).toBe(2);
    expect(tracked[0].sources).toEqual(['manual', 'scheduled']);
    expect((tracked[0].firstCapturedAt ?? '') <= (tracked[0].lastCapturedAt ?? '')).toBe(true);
    expect((await store.trackedAsins('NONEXISTENT'))).toHaveLength(0);
  });
});

describe('CompetitorResearchService gates and honesty', () => {
  it('brandAnalyticsReport fails closed without explicit brand eligibility confirmation', async () => {
    const { svc } = makeService();
    await expect(
      svc.brandAnalyticsReport(MID, 'searchQueryPerformance', {})
    ).rejects.toThrow(/brand-registered/i);
  });

  it('brandAnalyticsReport uses the pinned official report type when eligible', async () => {
    const start = vi.fn().mockResolvedValue({ reportId: 'R1' });
    const { svc } = makeService({ reports: { start } });
    await svc.brandAnalyticsReport(MID, 'searchCatalogPerformance', {
      brandEligibilityConfirmed: true,
      approved: true,
      dataStartTime: '2026-09-01T00:00:00Z'
    });
    expect(start).toHaveBeenCalledWith(MID, {
      reportType: 'GET_BRAND_ANALYTICS_SEARCH_CATALOG_PERFORMANCE_REPORT',
      dataStartTime: '2026-09-01T00:00:00Z',
      dataEndTime: undefined
    }, true);
  });

  it('subscribeOfferChanges always uses the verified ANY_OFFER_CHANGED notification type', async () => {
    const create = vi.fn().mockResolvedValue({ subscriptionId: 'S1' });
    const { svc } = makeService({ notifications: { create } });
    await svc.subscribeOfferChanges(MID, { destinationId: 'D1', approved: true });
    expect(create).toHaveBeenCalledWith(MID, expect.objectContaining({
      notificationType: 'ANY_OFFER_CHANGED',
      destinationId: 'D1',
      approved: true
    }));
  });

  it('keywordRank honestly reports unavailable instead of fabricating rank', () => {
    const { svc } = makeService();
    const gap = svc.keywordRank();
    expect(gap.available).toBe(false);
    expect(gap.metric).toBe('competitor_keyword_rank');
    expect(gap.reason).toBe('unavailable from authorized sources');
    expect(gap.legalAlternatives.length).toBeGreaterThan(0);
  });

  it('reviewVelocity honestly reports unavailable instead of fabricating velocity', () => {
    const { svc } = makeService();
    const gap = svc.reviewVelocity();
    expect(gap.available).toBe(false);
    expect(gap.metric).toBe('competitor_review_velocity');
    expect(gap.reason).toBe('unavailable from authorized sources');
  });

  it('bsr requests salesRanks from the catalog API', async () => {
    const get = vi.fn().mockResolvedValue({ payload: {} });
    const { svc } = makeService({ catalog: { get } });
    await svc.bsr(MID, ASIN);
    expect(get).toHaveBeenCalledWith(MID, ASIN, { includedData: ['salesRanks', 'summaries'] });
  });
});
