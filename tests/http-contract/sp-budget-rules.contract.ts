import { describe, it, vi } from 'vitest';
import { SponsoredProductsBudgetRulesService } from '../../src/ads/sp-budget-rules.js';
import { MID, PROFILE, assertContract, approved, mockRequest } from './harness.js';

export const COVERED_OP_IDS: string[] = [
  'ads.sp.listBudgetRules.v3',
  'ads.sp.getBudgetRule.v3',
  'ads.sp.budgetRulesForCampaign.v3',
  'ads.sp.createBudgetRules.v3',
  'ads.sp.updateBudgetRules.v3',
  'ads.sp.associateBudgetRules.v3',
  'ads.sp.disassociateBudgetRule.v3',
];

export function defineContractTests() {
  describe('sp-budget-rules http contract', () => {
    it('listBudgetRules -> GET /sp/budgetRules', async () => {
      const request = mockRequest();
      const svc = new SponsoredProductsBudgetRulesService({ request } as any);
      await svc.listBudgetRules('PROFILE1');
      assertContract(request, 'ads.sp.listBudgetRules.v3', '/sp/budgetRules');
    });
    it('getBudgetRule -> GET /sp/budgetRules/{budgetRuleId}', async () => {
      const request = mockRequest();
      const svc = new SponsoredProductsBudgetRulesService({ request } as any);
      await svc.getBudgetRule('PROFILE1', 'BUDGETRULE1');
      assertContract(request, 'ads.sp.getBudgetRule.v3', '/sp/budgetRules/BUDGETRULE1');
    });
    it('budgetRulesForCampaign -> GET /sp/campaigns/{campaignId}/budgetRules', async () => {
      const request = mockRequest();
      const svc = new SponsoredProductsBudgetRulesService({ request } as any);
      await svc.budgetRulesForCampaign('PROFILE1', 'CAMPAIGN1');
      assertContract(request, 'ads.sp.budgetRulesForCampaign.v3', '/sp/campaigns/CAMPAIGN1/budgetRules');
    });
    it('createBudgetRules -> POST /sp/budgetRules', async () => {
      const request = mockRequest([]);
      const svc = new SponsoredProductsBudgetRulesService({ request } as any);
      await approved('createBudgetRules', () => svc.createBudgetRules('PROFILE1', {rules:{} as any}));
      assertContract(request, 'ads.sp.createBudgetRules.v3', '/sp/budgetRules');
    });
    it('updateBudgetRules -> PUT /sp/budgetRules', async () => {
      const request = mockRequest();
      const svc = new SponsoredProductsBudgetRulesService({ request } as any);
      await approved('updateBudgetRules', () => svc.updateBudgetRules('PROFILE1', {ruleId:{} as any}));
      assertContract(request, 'ads.sp.updateBudgetRules.v3', '/sp/budgetRules');
    });
    it('associateBudgetRules -> POST /sp/campaigns/{campaignId}/budgetRules', async () => {
      const request = mockRequest({}, [{ruleId:'RULE1'}]);
      const svc = new SponsoredProductsBudgetRulesService({ request } as any);
      await approved('associateBudgetRules', () => svc.associateBudgetRules(PROFILE, {campaignId:'CAMPAIGN1',budgetRuleIds:['RULE1']}));
      assertContract(request, 'ads.sp.associateBudgetRules.v3', '/sp/campaigns/CAMPAIGN1/budgetRules');
    });
    it('disassociateBudgetRule -> DELETE /sp/campaigns/{campaignId}/budgetRules/{budgetRuleId}', async () => {
      const request = mockRequest({}, []);
      const svc = new SponsoredProductsBudgetRulesService({ request } as any);
      await approved('disassociateBudgetRule', () => svc.disassociateBudgetRule(PROFILE, {campaignId:'CAMPAIGN1',budgetRuleId:'RULE1'}));
      assertContract(request, 'ads.sp.disassociateBudgetRule.v3', '/sp/campaigns/CAMPAIGN1/budgetRules/RULE1');
    });
  });
}
