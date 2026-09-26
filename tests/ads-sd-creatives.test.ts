import { describe, expect, it, vi } from 'vitest';
import { SponsoredDisplayV3Service } from '../src/ads/sd-v3.js';
import { withApprovalGrant } from '../src/security/approval.js';

function grant(toolName:string) {
  return {
    approvalId:'ads-sdcreative-test',
    toolName,
    sellerId:'SELLER1',
    scopeId:'PROFILE1',
    marketplaceId:'PROFILE1',
    expiresAt:Math.floor(Date.now()/1000)+60
  };
}

describe('SD creatives',()=>{
  it('lists creatives via GET /sd/creatives',async()=>{
    const request=vi.fn().mockResolvedValue([{creativeId:'CR1'}]);
    const service=new SponsoredDisplayV3Service({request} as any);
    await service.listCreatives('PROFILE1');
    expect(request.mock.calls[0][0]).toMatchObject({
      id:'ads.sd.creatives.v3',
      method:'GET',
      path:'/sd/creatives',
      risk:'read'
    });
  });

  it('creates creatives referencing CAL assets and verifies',async()=>{
    const request=vi.fn()
      .mockResolvedValueOnce([{code:'SUCCESS',creativeId:'CR1'}])
      .mockResolvedValueOnce([{creativeId:'CR1',assetId:'A1'}]);
    const service=new SponsoredDisplayV3Service({request} as any);

    await expect(service.createCreatives('PROFILE1',{
      creatives:[{assetId:'A1',assetVersion:'V1'}],
      approved:true
    })).rejects.toThrow(/Runtime owner approval required/);

    const result=await withApprovalGrant(grant('ads_sd_create_creatives'),()=>
      service.createCreatives('PROFILE1',{
        creatives:[{assetId:'A1',assetVersion:'V1'}],
        approved:true
      })
    );
    expect(result.verified).toBe(true);
    expect(result.creativeIds).toEqual(['CR1']);
    const createOp=request.mock.calls[0][0];
    expect(createOp.id).toBe('ads.sd.createCreatives.v3');
    expect(createOp.method).toBe('POST');
    expect(createOp.path).toBe('/sd/creatives');
    expect(createOp.risk).toBe('high-risk-write');
    expect(request.mock.calls[0][2].body).toEqual([
      {assetId:'A1',assetVersion:'V1'}
    ]);
  });

  it('updates creatives via PUT /sd/creatives',async()=>{
    const request=vi.fn()
      .mockResolvedValueOnce([{code:'SUCCESS',creativeId:'CR1'}])
      .mockResolvedValueOnce([{creativeId:'CR1',state:'paused'}]);
    const service=new SponsoredDisplayV3Service({request} as any);

    await expect(service.updateCreatives('PROFILE1',{
      creatives:[{creativeId:'CR1',state:'paused'}],
      approved:true
    })).rejects.toThrow(/Runtime owner approval required/);

    const result=await withApprovalGrant(grant('ads_sd_update_creatives'),()=>
      service.updateCreatives('PROFILE1',{
        creatives:[{creativeId:'CR1',state:'paused'}],
        approved:true
      })
    );
    expect(result.verified).toBe(true);
    expect(request.mock.calls[0][0]).toMatchObject({
      id:'ads.sd.updateCreatives.v3',
      method:'PUT',
      path:'/sd/creatives',
      risk:'high-risk-write'
    });
  });
});
