import { describe, expect, it, vi } from 'vitest';
import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { RecommendationsService } from '../src/ads/recommendations.js';
import { registerAdsTools } from '../src/mcp/register-ads.js';

function registeredToolNames():string[] {
  const server=new McpServer({name:'test',version:'0.0.0'});
  registerAdsTools(server,()=>({} as any));
  // _registeredTools is what the SDK's tools/list handler enumerates.
  return Object.keys((server as any)._registeredTools);
}

describe('Recommendations',()=>{
  it('reads SP campaign recommendations via the contract-verified GET endpoint',async()=>{
    const request=vi.fn().mockResolvedValue([{recommendationId:'R1'}]);
    const service=new RecommendationsService({request} as any);

    await service.spCampaignRecommendations('PROFILE1');
    expect(request).toHaveBeenCalledTimes(1);
    expect(request.mock.calls[0][0]).toMatchObject({
      id:'ads.recommendations.sp.campaign.recommendations',
      method:'GET',
      path:'/sp/campaign/recommendations',
      risk:'read'
    });
  });

  it('registers only the contract-verified recommendations tool',()=>{
    const names=registeredToolNames();
    expect(names).toContain('ads_sp_campaign_recommendations');
    for(const removed of [
      'ads_sp_fetch_campaign_recommendations',
      'ads_list_recommendations',
      'ads_apply_recommendations',
      'ads_update_recommendation'
    ]){
      expect(names).not.toContain(removed);
    }
  });

  it('no longer exposes the removed recommendation service methods',()=>{
    const service=new RecommendationsService({request:vi.fn()} as any);
    expect((service as any).spFetchCampaignRecommendations).toBeUndefined();
    expect((service as any).listRecommendations).toBeUndefined();
    expect((service as any).applyRecommendations).toBeUndefined();
    expect((service as any).updateRecommendation).toBeUndefined();
  });
});
