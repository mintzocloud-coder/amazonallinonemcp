import { describe, expect, it, vi } from 'vitest';
import { SponsoredProductsWriteService } from '../src/ads/sp-write.js';
import { withApprovalGrant } from '../src/security/approval.js';

describe('Sponsored Products write verification',()=>{
  it('requires runtime approval and verifies a campaign update by read-back',async()=>{
    const request=vi.fn()
      .mockResolvedValueOnce({campaigns:{success:[{campaignId:1}],error:[]}})
      .mockResolvedValueOnce({campaignId:1,state:'PAUSED',budget:{budgetType:'DAILY',budget:20}});
    const service=new SponsoredProductsWriteService({request} as any);

    await expect(service.updateCampaign('PROFILE1',{
      campaignId:1,
      state:'PAUSED',
      dailyBudget:20,
      approved:true
    })).rejects.toThrow(/Runtime owner approval required/);

    const grant={
      approvalId:'ads-write-test',
      toolName:'ads_sp_update_campaign',
      sellerId:'SELLER1',
      scopeId:'PROFILE1',
      marketplaceId:'PROFILE1',
      expiresAt:Math.floor(Date.now()/1000)+60
    };

    const result=await withApprovalGrant(grant,()=>service.updateCampaign('PROFILE1',{
      campaignId:1,
      state:'PAUSED',
      dailyBudget:20,
      approved:true
    }));

    expect(result.verified).toBe(true);
    expect(result.readBack).toMatchObject({state:'PAUSED',budget:{budgetType:'DAILY',budget:20}});
    expect(request).toHaveBeenCalledTimes(2);
  });

  it('fails when read-back does not match the requested bid',async()=>{
    const request=vi.fn()
      .mockResolvedValueOnce({keywords:{success:[{keywordId:5}],error:[]}})
      .mockResolvedValueOnce({keywordId:5,bid:1.25});
    const service=new SponsoredProductsWriteService({request} as any);
    const grant={
      approvalId:'ads-keyword-test',
      toolName:'ads_sp_update_keyword',
      sellerId:'SELLER1',
      scopeId:'PROFILE1',
      marketplaceId:'PROFILE1',
      expiresAt:Math.floor(Date.now()/1000)+60
    };

    await expect(withApprovalGrant(grant,()=>service.updateKeyword('PROFILE1',{
      keywordId:5,
      bid:1.5,
      approved:true
    }))).rejects.toThrow(/verification failed/);
  });
});
