import { describe, expect, it, vi } from 'vitest';
import { SponsoredBrandsBudgetRulesService } from '../src/ads/sb-budget-rules.js';
import { withApprovalGrant } from '../src/security/approval.js';

function grant(toolName:string) {
  return {
    approvalId:'ads-sbrule-test',
    toolName,
    sellerId:'SELLER1',
    scopeId:'PROFILE1',
    marketplaceId:'PROFILE1',
    expiresAt:Math.floor(Date.now()/1000)+60
  };
}

const ruleDetails={
  name:'Diwali boost',
  ruleType:'SCHEDULE' as const,
  duration:{
    dateRangeTypeRuleDuration:{startDate:'20261018',endDate:'20261101'}
  },
  recurrence:{type:'DAILY' as const},
  budgetIncreaseBy:{type:'PERCENT' as const,value:25}
};

describe('SB budget rules',()=>{
  it('creates rules via POST /sb/budgetRules and verifies via read-back',async()=>{
    const request=vi.fn()
      .mockResolvedValueOnce([{code:'SUCCESS',ruleId:'R1'}])
      .mockResolvedValueOnce({ruleId:'R1',name:'Diwali boost'});
    const service=new SponsoredBrandsBudgetRulesService({request} as any);

    await expect(service.createBudgetRules('PROFILE1',{
      budgetRulesDetails:[ruleDetails],
      approved:true
    })).rejects.toThrow(/Runtime owner approval required/);

    const result=await withApprovalGrant(grant('ads_sb_create_budget_rule'),()=>
      service.createBudgetRules('PROFILE1',{
        budgetRulesDetails:[ruleDetails],
        approved:true
      })
    );
    expect(result.verified).toBe(true);
    expect(result.ruleIds).toEqual(['R1']);
    const createOp=request.mock.calls[0][0];
    expect(createOp.id).toBe('ads.sb.budgetRules.create');
    expect(createOp.method).toBe('POST');
    expect(createOp.path).toBe('/sb/budgetRules');
    expect(createOp.risk).toBe('high-risk-write');
    expect(request.mock.calls[0][2].body).toEqual({
      budgetRulesDetails:[ruleDetails]
    });
  });

  it('lists via GET /sb/budgetRules and gets one rule by id',async()=>{
    const request=vi.fn()
      .mockResolvedValueOnce([{ruleId:'R1'}])
      .mockResolvedValueOnce({ruleId:'R1',name:'Diwali boost'});
    const service=new SponsoredBrandsBudgetRulesService({request} as any);

    await service.listBudgetRules('PROFILE1',{pageSize:30});
    expect(request.mock.calls[0][0]).toMatchObject({
      id:'ads.sb.budgetRules.list',
      method:'GET',
      path:'/sb/budgetRules',
      risk:'read'
    });
    expect(request.mock.calls[0][2].query).toEqual({pageSize:30});

    await service.getBudgetRule('PROFILE1','R1');
    expect(request.mock.calls[1][0]).toMatchObject({
      id:'ads.sb.budgetRules.get',
      method:'GET',
      path:'/sb/budgetRules/R1',
      risk:'read'
    });
  });
});
