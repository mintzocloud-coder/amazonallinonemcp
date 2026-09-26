import { describe, expect, it, vi } from 'vitest';
import { SponsoredProductsNegativesService } from '../src/ads/sp-negatives.js';
import { SponsoredProductsGuidanceService } from '../src/ads/sp-guidance.js';
import { SponsoredProductsBudgetRulesService } from '../src/ads/sp-budget-rules.js';
import { SponsoredDisplayV3Service } from '../src/ads/sd-v3.js';
import { withApprovalGrant } from '../src/security/approval.js';

function grantFor(toolName:string){
  return {
    approvalId:'ads-test-'+toolName,
    toolName,
    sellerId:'SELLER1',
    scopeId:'PROFILE1',
    marketplaceId:'PROFILE1',
    expiresAt:Math.floor(Date.now()/1000)+60
  };
}

describe('Sponsored Products negatives CRUD',()=>{
  it('requires runtime approval for negative keyword creation',async()=>{
    const request=vi.fn();
    const service=new SponsoredProductsNegativesService({request} as any);

    await expect(service.createNegativeKeywords('PROFILE1',{
      items:[{
        campaignId:'c1',
        adGroupId:'ag1',
        keywordText:'free',
        matchType:'NEGATIVE_EXACT'
      }],
      approved:true
    })).rejects.toThrow(/Runtime owner approval required/);
    expect(request).not.toHaveBeenCalled();
  });

  it('creates a negative keyword and verifies it by read-back',async()=>{
    const request=vi.fn()
      .mockResolvedValueOnce([{code:'SUCCESS',keywordId:'nk1'}])
      .mockResolvedValueOnce([{
        keywordId:'nk1',
        campaignId:'c1',
        adGroupId:'ag1',
        keywordText:'free',
        matchType:'NEGATIVE_EXACT',
        state:'ENABLED'
      }]);
    const service=new SponsoredProductsNegativesService({request} as any);

    const result=await withApprovalGrant(
      grantFor('ads_sp_create_negative_keywords'),
      ()=>service.createNegativeKeywords('PROFILE1',{
        items:[{
          campaignId:'c1',
          adGroupId:'ag1',
          keywordText:'free',
          matchType:'NEGATIVE_EXACT'
        }],
        approved:true
      })
    );

    expect(result.createdIds).toEqual(['nk1']);
    expect(result.verified).toBe(true);
    expect(request.mock.calls[0][0].path).toBe('/sp/negativeKeywords');
    expect(request.mock.calls[0][0].method).toBe('POST');
    expect(request.mock.calls[1][0].path).toBe('/sp/negativeKeywords/list');
  });

  it('deletes campaign negative targets and verifies absence by read-back',async()=>{
    const request=vi.fn()
      .mockResolvedValueOnce([{code:'SUCCESS'}])
      .mockResolvedValueOnce([{
        targetId:'t9',
        campaignId:'c1',
        state:'ENABLED'
      }]);
    const service=new SponsoredProductsNegativesService({request} as any);

    const result=await withApprovalGrant(
      grantFor('ads_sp_delete_campaign_negative_targets'),
      ()=>service.deleteCampaignNegativeTargets('PROFILE1',{
        ids:['t1'],
        campaignIdFilter:['c1'],
        approved:true
      })
    );

    expect(result.deletedIds).toEqual(['t1']);
    expect(result.verified).toBe(true);
    expect(request.mock.calls[0][0].path)
      .toBe('/sp/campaignNegativeTargets/delete');
    expect(request.mock.calls[0][2].body).toEqual({
      campaignNegativeTargetIdFilter:{include:['t1']}
    });
  });

  it('flags a negative target update whose read-back does not match',async()=>{
    const request=vi.fn()
      .mockResolvedValueOnce([{code:'SUCCESS'}])
      .mockResolvedValueOnce([{
        targetId:'t1',
        campaignId:'c1',
        adGroupId:'ag1',
        state:'ENABLED'
      }]);
    const service=new SponsoredProductsNegativesService({request} as any);

    const result=await withApprovalGrant(
      grantFor('ads_sp_update_negative_targets'),
      ()=>service.updateNegativeTargets('PROFILE1',{
        items:[{targetId:'t1',state:'PAUSED'}],
        campaignIdFilter:['c1'],
        approved:true
      })
    );

    expect(result.verified).toBe(false);
    expect(result.mismatches?.join(' ')).toMatch(/state/);
    expect(request.mock.calls[0][0].method).toBe('PUT');
    expect(request.mock.calls[0][0].path).toBe('/sp/negativeTargets');
  });
});

describe('Sponsored Products bid guidance',()=>{
  it('requests keyword recommendations from the verified v3 endpoint',async()=>{
    const request=vi.fn().mockResolvedValueOnce({recommendations:[]});
    const service=new SponsoredProductsGuidanceService({request} as any);

    await service.keywordRecommendations('PROFILE1',{
      recommendationType:'KEYWORDS_FOR_ASINS',
      asins:['B09LJWZT6G'],
      sortDimension:'CLICKS',
      maxRecommendations:10,
      locale:'en_US'
    });

    const [operation,,options]=request.mock.calls[0];
    expect(operation.method).toBe('POST');
    expect(operation.path).toBe('/sp/targets/keywords/recommendations');
    expect(operation.risk).toBe('read');
    expect(options.body).toMatchObject({
      recommendationType:'KEYWORDS_FOR_ASINS',
      asins:['B09LJWZT6G'],
      sortDimension:'CLICKS',
      maxRecommendations:10,
      locale:'en_US'
    });
  });

  it('requests theme bid recommendations and budget recommendations',async()=>{
    const request=vi.fn()
      .mockResolvedValueOnce({recommendations:[]})
      .mockResolvedValueOnce({recommendations:[]});
    const service=new SponsoredProductsGuidanceService({request} as any);

    await service.bidRecommendations('PROFILE1',{
      recommendationType:'BIDS_FOR_EXISTING_AD_GROUP',
      targetingExpressions:[{type:'KEYWORD_BROAD_MATCH',value:'av cable'}],
      campaignId:'c1',
      adGroupId:'ag1'
    });
    await service.budgetRecommendations('PROFILE1',{campaignIds:['c1']});

    expect(request.mock.calls[0][0].path)
      .toBe('/sp/targets/bid/recommendations');
    expect(request.mock.calls[1][0].path)
      .toBe('/sp/campaigns/budgetRecommendations');
    expect(request.mock.calls[1][2].body)
      .toEqual({campaignIds:['c1']});
  });
});

describe('Sponsored Products budget rules',()=>{
  it('requires runtime approval for budget rule creation',async()=>{
    const request=vi.fn();
    const service=new SponsoredProductsBudgetRulesService({request} as any);

    await expect(service.createBudgetRules('PROFILE1',{
      rules:[{
        name:'ACOS guard',
        ruleType:'PERFORMANCE',
        duration:{dateRangeTypeRuleDuration:{
          startDate:'20260301',
          endDate:'20260430'
        }},
        recurrence:{type:'DAILY'},
        budgetIncreaseBy:{type:'PERCENT',value:20},
        performanceMeasureCondition:{
          metricName:'ACOS',
          threshold:20,
          comparisonOperator:'LESS_THAN_OR_EQUAL_TO'
        }
      }],
      approved:true
    })).rejects.toThrow(/Runtime owner approval required/);
    expect(request).not.toHaveBeenCalled();
  });

  it('creates a budget rule and verifies it by read-back',async()=>{
    const request=vi.fn()
      .mockResolvedValueOnce([{code:'SUCCESS',ruleId:'r1'}])
      .mockResolvedValueOnce({
        ruleId:'r1',
        name:'ACOS guard',
        ruleState:'ACTIVE'
      });
    const service=new SponsoredProductsBudgetRulesService({request} as any);

    const result=await withApprovalGrant(
      grantFor('ads_sp_create_budget_rule'),
      ()=>service.createBudgetRules('PROFILE1',{
        rules:[{
          name:'ACOS guard',
          ruleType:'PERFORMANCE',
          duration:{dateRangeTypeRuleDuration:{
            startDate:'20260301',
            endDate:'20260430'
          }},
          recurrence:{type:'DAILY'},
          budgetIncreaseBy:{type:'PERCENT',value:20},
          performanceMeasureCondition:{
            metricName:'ACOS',
            threshold:20,
            comparisonOperator:'LESS_THAN_OR_EQUAL_TO'
          }
        }],
        approved:true
      })
    );

    expect(result.ruleIds).toEqual(['r1']);
    expect(result.verified).toBe(true);
    expect(request.mock.calls[0][0].method).toBe('POST');
    expect(request.mock.calls[0][0].path).toBe('/sp/budgetRules');
    expect(request.mock.calls[1][0].path).toBe('/sp/budgetRules/r1');
  });

  it('associates a rule with a campaign and verifies membership',async()=>{
    const request=vi.fn()
      .mockResolvedValueOnce({code:'SUCCESS'})
      .mockResolvedValueOnce([{ruleId:'r1',name:'ACOS guard'}]);
    const service=new SponsoredProductsBudgetRulesService({request} as any);

    const result=await withApprovalGrant(
      grantFor('ads_sp_associate_budget_rule'),
      ()=>service.associateBudgetRules('PROFILE1',{
        campaignId:'c1',
        budgetRuleIds:['r1'],
        approved:true
      })
    );

    expect(result.verified).toBe(true);
    expect(request.mock.calls[0][0].path)
      .toBe('/sp/campaigns/c1/budgetRules');
    expect(request.mock.calls[0][2].body)
      .toEqual({budgetRuleIds:['r1']});
  });
});

describe('Sponsored Display budget rule update',()=>{
  it('requires runtime approval and verifies the update by read-back',async()=>{
    const request=vi.fn()
      .mockResolvedValueOnce([{code:'SUCCESS'}])
      .mockResolvedValueOnce({ruleId:'r7',ruleState:'PAUSED'});
    const service=new SponsoredDisplayV3Service({request} as any);

    await expect(service.updateBudgetRule('PROFILE1',{
      ruleId:'r7',
      ruleState:'PAUSED',
      approved:true
    })).rejects.toThrow(/Runtime owner approval required/);

    const result=await withApprovalGrant(
      grantFor('ads_sd_update_budget_rule'),
      ()=>service.updateBudgetRule('PROFILE1',{
        ruleId:'r7',
        ruleState:'PAUSED',
        approved:true
      })
    );

    expect(result.verified).toBe(true);
    expect(request.mock.calls[0][0].method).toBe('PUT');
    expect(request.mock.calls[0][0].path).toBe('/sd/budgetRules');
    expect(request.mock.calls[0][2].body).toEqual({
      budgetRulesDetails:[{ruleId:'r7',ruleState:'PAUSED'}]
    });
    expect(request.mock.calls[1][0].path).toBe('/sd/budgetRules/r7');
  });
});
