import { describe, expect, it, vi } from 'vitest';
import { RecommendationsService } from '../src/ads/recommendations.js';
import { withApprovalGrant } from '../src/security/approval.js';

function grant(toolName:string) {
  return {
    approvalId:'ads-recs-test',
    toolName,
    sellerId:'SELLER1',
    scopeId:'PROFILE1',
    marketplaceId:'PROFILE1',
    expiresAt:Math.floor(Date.now()/1000)+60
  };
}

describe('Recommendations',()=>{
  it('reads SP campaign recommendations via GET and POST',async()=>{
    const request=vi.fn()
      .mockResolvedValueOnce([{recommendationId:'R1'}])
      .mockResolvedValueOnce({recommendations:[{recommendationId:'R1'}]});
    const service=new RecommendationsService({request} as any);

    await service.spCampaignRecommendations('PROFILE1');
    expect(request.mock.calls[0][0]).toMatchObject({
      id:'ads.recommendations.sp.campaign.recommendations',
      method:'GET',
      path:'/sp/campaign/recommendations'
    });

    await service.spFetchCampaignRecommendations('PROFILE1',{campaignIds:['C1']});
    expect(request.mock.calls[1][0]).toMatchObject({
      id:'ads.recommendations.sp.campaign.recommendations.fetch',
      method:'POST',
      path:'/sp/campaign/recommendations'
    });
    expect(request.mock.calls[1][2].body).toEqual({campaignIds:['C1']});
  });

  it('lists tactical recommendations',async()=>{
    const request=vi.fn().mockResolvedValue({recommendations:[]});
    const service=new RecommendationsService({request} as any);
    await service.listRecommendations('PROFILE1');
    expect(request.mock.calls[0][0]).toMatchObject({
      id:'ads.recommendations.list',
      method:'POST',
      path:'/recommendations/list'
    });
  });

  it('gates recommendation application behind approval',async()=>{
    const request=vi.fn().mockResolvedValue({applied:1});
    const service=new RecommendationsService({request} as any);

    await expect(service.applyRecommendations('PROFILE1',{
      recommendations:[{recommendationId:'R1'}],
      approved:true
    })).rejects.toThrow(/Runtime owner approval required/);

    await withApprovalGrant(grant('ads_apply_recommendations'),()=>
      service.applyRecommendations('PROFILE1',{
        recommendations:[{recommendationId:'R1'}],
        approved:true
      })
    );
    expect(request).toHaveBeenCalledTimes(1);
    expect(request.mock.calls[0][0]).toMatchObject({
      id:'ads.recommendations.apply',
      method:'POST',
      path:'/recommendations/apply',
      risk:'high-risk-write'
    });
  });

  it('updates a recommendation via PUT with a path-bound id',async()=>{
    const request=vi.fn().mockResolvedValue({recommendationId:'R1'});
    const service=new RecommendationsService({request} as any);

    await expect(service.updateRecommendation('PROFILE1',{
      recommendationId:'R1',
      payload:{status:'DISMISSED'},
      approved:true
    })).rejects.toThrow(/Runtime owner approval required/);

    await withApprovalGrant(grant('ads_update_recommendation'),()=>
      service.updateRecommendation('PROFILE1',{
        recommendationId:'R1',
        payload:{status:'DISMISSED'},
        approved:true
      })
    );
    expect(request.mock.calls[0][0]).toMatchObject({
      id:'ads.recommendations.update',
      method:'PUT',
      path:'/recommendations/R1'
    });
    expect(request.mock.calls[0][2].body).toEqual({status:'DISMISSED'});
  });
});
