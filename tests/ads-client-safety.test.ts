import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  AdsAmbiguousMutationError,
  AdsClient,
  AdsDuplicateMutationError,
  AdsProfileScopeError,
  type AdsOperation
} from '../src/ads/client.js';
import { MemoryIdempotencyStore } from '../src/core/idempotency.js';

const tokenProvider={
  async getAccessToken(){return 'ads-token';},
  clear(){}
};

const profiles=[{
  profileId:'PROFILE1',
  countryCode:'US',
  accountInfo:{id:'ADVERTISER1'}
}];

const readOp:AdsOperation={
  id:'ads.test.read',
  method:'GET',
  path:'/v2/test',
  risk:'read',
  defaultRatePerSecond:1000,
  defaultBurst:5
};

const writeOp:AdsOperation={
  id:'ads.test.create',
  method:'POST',
  path:'/v2/test',
  risk:'high-risk-write',
  defaultRatePerSecond:1000,
  defaultBurst:5
};

afterEach(()=>vi.unstubAllGlobals());

describe('AdsClient safety',()=>{
  it('rejects an unlinked profile before network access',async()=>{
    const fetchMock=vi.fn();
    vi.stubGlobal('fetch',fetchMock);

    const client=new AdsClient(tokenProvider,'client','na',profiles);

    await expect(
      client.request(readOp,'OTHER_PROFILE')
    ).rejects.toBeInstanceOf(AdsProfileScopeError);

    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('does not retry an ambiguous non-idempotent Ads POST after 5xx',async()=>{
    const fetchMock=vi.fn().mockResolvedValue(
      new Response(JSON.stringify({message:'server error'}),{
        status:500,
        headers:{'content-type':'application/json'}
      })
    );
    vi.stubGlobal('fetch',fetchMock);

    const client=new AdsClient(tokenProvider,'client','na',profiles);

    await expect(
      client.request(writeOp,'PROFILE1',{body:{x:1},retries:4})
    ).rejects.toBeInstanceOf(AdsAmbiguousMutationError);

    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it('blocks an identical successful Ads mutation inside the idempotency window',async()=>{
    const fetchMock=vi.fn().mockResolvedValue(
      new Response(JSON.stringify({id:'ok'}),{
        status:200,
        headers:{'content-type':'application/json'}
      })
    );
    vi.stubGlobal('fetch',fetchMock);

    const client=new AdsClient(
      tokenProvider,
      'client',
      'na',
      profiles,
      undefined,
      undefined,
      {
        store:new MemoryIdempotencyStore(),
        sellerId:'SELLER1',
        windowMs:60_000
      }
    );

    await client.request(writeOp,'PROFILE1',{body:{x:2}});

    await expect(
      client.request(writeOp,'PROFILE1',{body:{x:2}})
    ).rejects.toBeInstanceOf(AdsDuplicateMutationError);

    expect(fetchMock).toHaveBeenCalledTimes(1);
  });
});
