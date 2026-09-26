import { describe, expect, it, vi } from 'vitest';
import { SponsoredDisplayV3Service } from '../src/ads/sd-v3.js';
import { withApprovalGrant } from '../src/security/approval.js';

function approved<T>(fn:()=>T):T {
  return withApprovalGrant({
    approvalId:'sd-v3-test',
    toolName:'ads_sd_test',
    sellerId:'SELLER1',
    scopeId:'PROFILE1',
    marketplaceId:'PROFILE1',
    expiresAt:Math.floor(Date.now()/1000)+60
  },fn);
}

describe('Sponsored Display v3 core',()=>{
  it('creates a campaign then verifies it by current campaigns read-back',async()=>{
    const request=vi.fn()
      .mockResolvedValueOnce([
        {code:'SUCCESS',campaignId:361249207815999}
      ])
      .mockResolvedValueOnce([
        {
          campaignId:361249207815999,
          name:'SD launch',
          tactic:'T00030',
          startDate:'20260927',
          state:'paused',
          costType:'cpc',
          budget:10,
          budgetType:'daily'
        }
      ]);

    const service=new SponsoredDisplayV3Service({
      request
    } as any);

    const result=await approved(()=>service.createCampaign(
      'PROFILE1',
      {
        name:'SD launch',
        budget:10,
        startDate:'20260927',
        costType:'cpc',
        tactic:'T00030',
        approved:true
      }
    ));

    expect(result.verified).toBe(true);
    expect(result.campaignId).toBe('361249207815999');
    expect(request.mock.calls[0][2]).toMatchObject({
      body:[{
        name:'SD launch',
        tactic:'T00030',
        state:'paused'
      }]
    });
  });

  it('creates a manual audience target with the official expression shape',async()=>{
    const request=vi.fn()
      .mockResolvedValueOnce([
        {
          code:'SUCCESS',
          targetId:527772488260916
        }
      ])
      .mockResolvedValueOnce([
        {
          targetId:527772488260916,
          adGroupId:510480088424692,
          state:'enabled',
          expressionType:'manual',
          expression:[{
            type:'audience',
            value:[{
              type:'audienceSameAs',
              value:'370208451989309147'
            }]
          }]
        }
      ]);

    const service=new SponsoredDisplayV3Service({
      request
    } as any);

    const result=await approved(()=>service.createAudienceTarget(
      'PROFILE1',
      {
        adGroupId:'510480088424692',
        audienceId:'370208451989309147',
        bid:1.25,
        state:'enabled',
        approved:true
      }
    ));

    expect(result.verified).toBe(true);
    const body=request.mock.calls[0][2].body;
    expect(body[0].expression).toEqual([{
      type:'audience',
      value:[{
        type:'audienceSameAs',
        value:'370208451989309147'
      }]
    }]);
  });

  it('uses adType SD when listing audience taxonomy',async()=>{
    const request=vi.fn().mockResolvedValue({
      categoryPath:['In-market']
    });
    const service=new SponsoredDisplayV3Service({
      request
    } as any);

    await service.listAudienceTaxonomy(
      'PROFILE1',
      ['In-market']
    );

    expect(request.mock.calls[0][2]).toEqual({
      body:{
        adType:'SD',
        categoryPath:['In-market']
      }
    });
  });
});
