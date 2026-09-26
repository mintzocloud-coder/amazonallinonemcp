import { describe, expect, it, vi } from 'vitest';
import {
  SponsoredProductsOptimizationRulesService,
  OPTIMIZATION_RULES_MEDIA_TYPE
} from '../src/ads/sp-optimization-rules.js';
import { withApprovalGrant } from '../src/security/approval.js';

function grant(toolName:string) {
  return {
    approvalId:'ads-optrule-test',
    toolName,
    sellerId:'SELLER1',
    scopeId:'PROFILE1',
    marketplaceId:'PROFILE1',
    expiresAt:Math.floor(Date.now()/1000)+60
  };
}

describe('SP campaign optimization rules',()=>{
  it('sends the versioned media type as Accept and Content-Type',async()=>{
    const request=vi.fn().mockResolvedValue({ruleState:'ENABLED'});
    const service=new SponsoredProductsOptimizationRulesService({request} as any);
    await service.optimizationRuleState('PROFILE1');
    const [op,_,init]=request.mock.calls[0];
    expect(op.id).toBe('ads.sp.optimizationRules.state.v3');
    expect(op.path).toBe('/sp/rules/campaignOptimization/state');
    expect(init.headers.Accept).toBe(OPTIMIZATION_RULES_MEDIA_TYPE);
    expect(init.headers['Content-Type']).toBe(OPTIMIZATION_RULES_MEDIA_TYPE);
  });

  it('creates a rule and verifies via read-back',async()=>{
    const request=vi.fn()
      .mockResolvedValueOnce({campaignOptimizationId:'COR1'})
      .mockResolvedValueOnce({campaignOptimizationId:'COR1',ruleName:'Weekend boost'});
    const service=new SponsoredProductsOptimizationRulesService({request} as any);

    await expect(service.createOptimizationRule('PROFILE1',{
      rule:{ruleName:'Weekend boost',ruleType:'SCHEDULE'},
      approved:true
    })).rejects.toThrow(/Runtime owner approval required/);

    const result=await withApprovalGrant(grant('ads_sp_create_optimization_rule'),()=>
      service.createOptimizationRule('PROFILE1',{
        rule:{ruleName:'Weekend boost',ruleType:'SCHEDULE'},
        approved:true
      })
    );
    expect(result.verified).toBe(true);
    expect(result.campaignOptimizationId).toBe('COR1');
    expect(request.mock.calls[0][0]).toMatchObject({
      id:'ads.sp.optimizationRules.create.v3',
      method:'POST',
      path:'/sp/rules/campaignOptimization',
      risk:'high-risk-write'
    });
  });

  it('updates, deletes, and associates rules on the right paths',async()=>{
    const request=vi.fn()
      .mockResolvedValueOnce({campaignOptimizationId:'COR1'})
      .mockResolvedValueOnce({campaignOptimizationId:'COR1',ruleName:'Weekend boost'})
      .mockResolvedValueOnce({})
      .mockResolvedValueOnce([{code:'SUCCESS'}]);
    const service=new SponsoredProductsOptimizationRulesService({request} as any);

    await withApprovalGrant(grant('ads_sp_update_optimization_rule'),()=>
      service.updateOptimizationRule('PROFILE1',{
        rule:{campaignOptimizationId:'COR1',ruleState:'PAUSED'},
        approved:true
      })
    );
    expect(request.mock.calls[0][0]).toMatchObject({
      id:'ads.sp.optimizationRules.update.v3',
      method:'PUT',
      path:'/sp/rules/campaignOptimization'
    });

    await withApprovalGrant(grant('ads_sp_delete_optimization_rule'),()=>
      service.deleteOptimizationRule('PROFILE1',{
        campaignOptimizationId:'COR1',
        approved:true
      })
    );
    expect(request.mock.calls[2][0]).toMatchObject({
      id:'ads.sp.optimizationRules.delete.v3',
      method:'DELETE',
      path:'/sp/rules/campaignOptimization/COR1',
      risk:'high-risk-write'
    });

    await withApprovalGrant(grant('ads_sp_associate_optimization_rules'),()=>
      service.associateOptimizationRules('PROFILE1',{
        campaignId:'C1',
        campaignOptimizationIds:['COR1'],
        approved:true
      })
    );
    expect(request.mock.calls[3][0]).toMatchObject({
      id:'ads.sp.optimizationRules.associate.v3',
      method:'POST',
      path:'/sp/campaigns/C1/optimizationRules',
      risk:'high-risk-write'
    });
    expect(request.mock.calls[3][2].body).toEqual({
      campaignOptimizationIds:['COR1']
    });
  });

  it('checks eligibility and gets one rule',async()=>{
    const request=vi.fn()
      .mockResolvedValueOnce({eligible:true})
      .mockResolvedValueOnce({campaignOptimizationId:'COR1'});
    const service=new SponsoredProductsOptimizationRulesService({request} as any);

    await service.optimizationRuleEligibility('PROFILE1');
    expect(request.mock.calls[0][0]).toMatchObject({
      id:'ads.sp.optimizationRules.eligibility.v3',
      method:'POST',
      path:'/sp/rules/campaignOptimization/eligibility'
    });

    await service.getOptimizationRule('PROFILE1','COR1');
    expect(request.mock.calls[1][0]).toMatchObject({
      id:'ads.sp.optimizationRules.get.v3',
      method:'GET',
      path:'/sp/rules/campaignOptimization/COR1'
    });
  });
});
