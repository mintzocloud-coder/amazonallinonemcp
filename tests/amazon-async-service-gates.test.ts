import { describe, expect, it, vi, afterEach } from 'vitest';
import { AmazonAsyncJobsService } from '../src/jobs/amazon-async-service.js';
import { DataKioskService } from '../src/domains/data-kiosk.js';
import { ListingsFeedService } from '../src/domains/feeds.js';
import { MemoryJobStore } from '../src/jobs/job-store.js';
import { withApprovalGrant } from '../src/security/approval.js';
import { PolicyError } from '../src/core/policy.js';

const MID = 'ATVPDKIKX0DER';

function approved<T>(fn: () => T): T {
  return withApprovalGrant(
    {
      approvalId: 'async-gate-test',
      toolName: 'test',
      sellerId: 'SELLER1',
      scopeId: MID,
      marketplaceId: MID,
      expiresAt: Math.floor(Date.now() / 1000) + 60
    },
    fn
  );
}

function makeService(store: MemoryJobStore, createSpy = vi.spyOn(store, 'create')) {
  const request = vi.fn().mockResolvedValue({
    queryId: 'Q1',
    feedId: 'F1',
    feedDocumentId: 'FD1',
    url: 'https://upload.example.test/doc'
  });
  const dataKiosk = new DataKioskService({ request } as any);
  const feeds = new ListingsFeedService({ request } as any);
  const service = new AmazonAsyncJobsService(store, 'SELLER1', dataKiosk, feeds);
  return { service, createSpy, request };
}

// submitJsonListingsFeed PUTs the document to the pre-signed URL Amazon
// returns; the upload stub is installed per-test (afterEach restores the
// real fetch) so these tests stay offline.
const realFetch = globalThis.fetch;
afterEach(() => {
  globalThis.fetch = realFetch;
});

describe('startDataKioskQuery approval gate position', () => {
  it('rejects unapproved calls with ZERO job-store writes', async () => {
    const store = new MemoryJobStore();
    const { service, createSpy } = makeService(store);
    await expect(service.startDataKioskQuery(MID, 'query { x }', false)).rejects.toBeInstanceOf(
      PolicyError
    );
    expect(createSpy).not.toHaveBeenCalled();
  });

  it('creates the job only after the gate passes', async () => {
    const store = new MemoryJobStore();
    const { service, createSpy } = makeService(store);
    const result = await approved(() => service.startDataKioskQuery(MID, 'query { x }', true));
    expect(createSpy).toHaveBeenCalledTimes(1);
    expect(result.queryId).toBe('Q1');
    expect(result.jobId).toBeTruthy();
  });
});

describe('startJsonListingsFeed approval gate position', () => {
  it('rejects unapproved calls with ZERO job-store writes', async () => {
    const store = new MemoryJobStore();
    const { service, createSpy } = makeService(store);
    await expect(service.startJsonListingsFeed(MID, { items: [] }, false)).rejects.toBeInstanceOf(
      PolicyError
    );
    expect(createSpy).not.toHaveBeenCalled();
  });

  it('creates the job only after the gate passes', async () => {
    globalThis.fetch = (async () => new Response(null, { status: 200 })) as any;
    const store = new MemoryJobStore();
    const { service, createSpy } = makeService(store);
    const result = await approved(() => service.startJsonListingsFeed(MID, { items: [] }, true));
    expect(createSpy).toHaveBeenCalledTimes(1);
    expect(result.feedId).toBe('F1');
    expect(result.jobId).toBeTruthy();
  });
});
