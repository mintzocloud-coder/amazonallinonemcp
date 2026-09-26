import { describe, expect, it, vi } from 'vitest';
import { SponsoredProductsWriteService } from '../src/ads/sp-write.js';
import { withApprovalGrant } from '../src/security/approval.js';

function grant(toolName:string) {
  return {
    approvalId:'ads-spv3-test',
    toolName,
    sellerId:'SELLER1',
    scopeId:'PROFILE1',
    marketplaceId:'PROFILE1',
    expiresAt:Math.floor(Date.now()/1000)+60
  };
}

describe('SP v3 writes',()=>{
  it('creates a campaign via POST /sp/campaigns and verifies',async()=>{
    const request=vi.fn()
      .mockResolvedValueOnce([{code:'SUCCESS',campaignId:101}])
      .mockResolvedValueOnce({campaignId:101,name:'V3 campaign',state:'PAUSED',dailyBudget:25});
    const service=new SponsoredProductsWriteService({request} as any);

    await expect(service.createCampaignV3('PROFILE1',{
      name:'V3 campaign',
      targetingType:'MANUAL',
      budget:{budgetType:'DAILY',budget:25},
      approved:true
    })).rejects.toThrow(/Runtime owner approval required/);

    const result=await withApprovalGrant(grant('ads_sp_create_campaign'),()=>
      service.createCampaignV3('PROFILE1',{
        name:'V3 campaign',
        targetingType:'MANUAL',
        budget:{budgetType:'DAILY',budget:25},
        approved:true
      })
    );
    expect(result.verified).toBe(true);
    expect(result.campaignId).toBe('101');
    const createOp=request.mock.calls[0][0];
    expect(createOp.id).toBe('ads.sp.createCampaign.v3');
    expect(createOp.method).toBe('POST');
    expect(createOp.path).toBe('/sp/campaigns');
    // official v3 create shape: budget is {budgetType:'DAILY', budget}, never flat dailyBudget
    expect(request.mock.calls[0][2].body).toEqual([{
      name:'V3 campaign',
      targetingType:'MANUAL',
      state:'PAUSED',
      budget:{budgetType:'DAILY',budget:25}
    }]);
    expect(request.mock.calls[0][2].body[0].dailyBudget).toBeUndefined();
  });

  it('deletes a campaign via POST /sp/campaigns/delete',async()=>{
    const request=vi.fn().mockResolvedValue([{code:'SUCCESS',campaignId:101}]);
    const service=new SponsoredProductsWriteService({request} as any);

    await expect(service.deleteCampaignV3('PROFILE1',{
      campaignId:101,
      approved:true
    })).rejects.toThrow(/Runtime owner approval required/);

    await withApprovalGrant(grant('ads_sp_delete_campaign'),()=>
      service.deleteCampaignV3('PROFILE1',{campaignId:101,approved:true})
    );
    expect(request.mock.calls[0][0]).toMatchObject({
      id:'ads.sp.deleteCampaign.v3',
      method:'POST',
      path:'/sp/campaigns/delete',
      risk:'high-risk-write'
    });
    expect(request.mock.calls[0][2].body).toEqual([{campaignId:101}]);
  });

  it('creates and deletes an ad group on the v3 paths',async()=>{
    const request=vi.fn()
      .mockResolvedValueOnce([{code:'SUCCESS',adGroupId:202}])
      .mockResolvedValueOnce({adGroupId:202,campaignId:101,name:'V3 group',state:'PAUSED'})
      .mockResolvedValueOnce([{code:'SUCCESS',adGroupId:202}]);
    const service=new SponsoredProductsWriteService({request} as any);

    const created=await withApprovalGrant(grant('ads_sp_create_ad_group'),()=>
      service.createAdGroupV3('PROFILE1',{
        campaignId:101,
        name:'V3 group',
        approved:true
      })
    );
    expect(created.verified).toBe(true);
    expect(created.adGroupId).toBe('202');
    expect(request.mock.calls[0][0]).toMatchObject({
      id:'ads.sp.createAdGroup.v3',
      method:'POST',
      path:'/sp/adGroups'
    });

    await withApprovalGrant(grant('ads_sp_delete_ad_group'),()=>
      service.deleteAdGroupV3('PROFILE1',{adGroupId:202,approved:true})
    );
    expect(request.mock.calls[2][0]).toMatchObject({
      id:'ads.sp.deleteAdGroup.v3',
      method:'POST',
      path:'/sp/adGroups/delete'
    });
  });

  it('creates, updates, and deletes product ads on the v3 paths',async()=>{
    const request=vi.fn()
      .mockResolvedValueOnce([{code:'SUCCESS',adId:303}])
      .mockResolvedValueOnce({adId:303,campaignId:101,adGroupId:202,asin:'B0TEST',state:'PAUSED'})
      .mockResolvedValueOnce([{code:'SUCCESS',adId:303}])
      .mockResolvedValueOnce({adId:303,state:'ENABLED'})
      .mockResolvedValueOnce([{code:'SUCCESS',adId:303}]);
    const service=new SponsoredProductsWriteService({request} as any);

    const created=await withApprovalGrant(grant('ads_sp_create_product_ad'),()=>
      service.createProductAdV3('PROFILE1',{
        campaignId:101,
        adGroupId:202,
        asin:'B0TEST',
        approved:true
      })
    );
    expect(created.verified).toBe(true);
    expect(created.adId).toBe('303');
    expect(request.mock.calls[0][0]).toMatchObject({
      id:'ads.sp.createProductAd.v3',
      method:'POST',
      path:'/sp/productAds'
    });

    const updated=await withApprovalGrant(grant('ads_sp_update_product_ad'),()=>
      service.updateProductAdV3('PROFILE1',{
        adId:303,
        state:'ENABLED',
        approved:true
      })
    );
    expect(updated.verified).toBe(true);
    expect(request.mock.calls[2][0]).toMatchObject({
      id:'ads.sp.updateProductAd.v3',
      method:'PUT',
      path:'/sp/productAds'
    });

    await withApprovalGrant(grant('ads_sp_delete_product_ad'),()=>
      service.deleteProductAdV3('PROFILE1',{adId:303,approved:true})
    );
    expect(request.mock.calls[4][0]).toMatchObject({
      id:'ads.sp.deleteProductAd.v3',
      method:'POST',
      path:'/sp/productAds/delete'
    });
  });
});
