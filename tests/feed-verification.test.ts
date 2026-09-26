import { afterEach, describe, expect, it, vi } from 'vitest';
import { ListingsFeedService } from '../src/domains/feeds.js';
import { withApprovalGrant } from '../src/security/approval.js';

function approved<T>(fn:()=>T):T {
  return withApprovalGrant({
    approvalId:'feed-test',
    toolName:'test',
    sellerId:'SELLER1',
    scopeId:'ATVPDKIKX0DER',
    marketplaceId:'ATVPDKIKX0DER',
    expiresAt:Math.floor(Date.now()/1000)+60
  },fn);
}

afterEach(()=>vi.unstubAllGlobals());

describe('Feed verification',()=>{
  it('marks JSON listings feed pending immediately after submission',async()=>{
    const request=vi.fn()
      .mockResolvedValueOnce({
        feedDocumentId:'DOC1',
        url:'https://upload.example.test/feed'
      })
      .mockResolvedValueOnce({
        feedId:'FEED1'
      });

    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue(
        new Response('',{status:200})
      )
    );

    const service=new ListingsFeedService({request} as any);
    const result=await approved(()=>service.submitJsonListingsFeed(
      'ATVPDKIKX0DER',
      {header:{sellerId:'SELLER1'},messages:[]},
      true
    ));

    expect(result.feedId).toBe('FEED1');
    expect(result.verified).toBe(false);
    expect(result.verificationStatus).toBe('pending');
  });

  it('verifies cancelled feed status by GET',async()=>{
    const request=vi.fn()
      .mockResolvedValueOnce(undefined)
      .mockResolvedValueOnce({
        feedId:'FEED1',
        processingStatus:'CANCELLED'
      });

    const service=new ListingsFeedService({request} as any);
    const result=await approved(()=>service.cancel(
      'ATVPDKIKX0DER',
      'FEED1',
      true
    ));

    expect(result.verified).toBe(true);
  });
});
