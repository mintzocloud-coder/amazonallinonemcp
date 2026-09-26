import { describe, it, vi } from 'vitest';
import { SponsoredProductsOptimizationRulesService } from '../../src/ads/sp-optimization-rules.js';
import { MID, PROFILE, assertContract, approved, mockRequest } from './harness.js';

export const COVERED_OP_IDS: string[] = [
  'ads.sp.optimizationRules.create.v3',
  'ads.sp.optimizationRules.update.v3',
  'ads.sp.optimizationRules.get.v3',
  'ads.sp.optimizationRules.eligibility.v3',
  'ads.sp.optimizationRules.state.v3',
  'ads.sp.optimizationRules.delete.v3',
  'ads.sp.optimizationRules.associate.v3',
];

export function defineContractTests() {
  describe('sp-optimization-rules http contract', () => {
    it('createOptimizationRule -> POST /sp/rules/campaignOptimization', async () => {
      const request = mockRequest({campaignOptimizationId:'OPT1'});
      const svc = new SponsoredProductsOptimizationRulesService({ request } as any);
      await approved('createOptimizationRule', () => svc.createOptimizationRule('PROFILE1', {rule:{}}));
      assertContract(request, 'ads.sp.optimizationRules.create.v3', '/sp/rules/campaignOptimization');
    });
    it('updateOptimizationRule -> PUT /sp/rules/campaignOptimization', async () => {
      const request = mockRequest();
      const svc = new SponsoredProductsOptimizationRulesService({ request } as any);
      await approved('updateOptimizationRule', () => svc.updateOptimizationRule('PROFILE1', {rule:{}}));
      assertContract(request, 'ads.sp.optimizationRules.update.v3', '/sp/rules/campaignOptimization');
    });
    it('getOptimizationRule -> GET /sp/rules/campaignOptimization/{campaignOptimizationId}', async () => {
      const request = mockRequest();
      const svc = new SponsoredProductsOptimizationRulesService({ request } as any);
      await svc.getOptimizationRule('PROFILE1', 'CAMPAIGNOPTIMIZATION1');
      assertContract(request, 'ads.sp.optimizationRules.get.v3', '/sp/rules/campaignOptimization/CAMPAIGNOPTIMIZATION1');
    });
    it('optimizationRuleEligibility -> POST /sp/rules/campaignOptimization/eligibility', async () => {
      const request = mockRequest();
      const svc = new SponsoredProductsOptimizationRulesService({ request } as any);
      await svc.optimizationRuleEligibility('PROFILE1');
      assertContract(request, 'ads.sp.optimizationRules.eligibility.v3', '/sp/rules/campaignOptimization/eligibility');
    });
    it('optimizationRuleState -> POST /sp/rules/campaignOptimization/state', async () => {
      const request = mockRequest();
      const svc = new SponsoredProductsOptimizationRulesService({ request } as any);
      await svc.optimizationRuleState('PROFILE1');
      assertContract(request, 'ads.sp.optimizationRules.state.v3', '/sp/rules/campaignOptimization/state');
    });
    it('deleteOptimizationRule -> DELETE /sp/rules/campaignOptimization/{campaignOptimizationId}', async () => {
      const request = mockRequest();
      const svc = new SponsoredProductsOptimizationRulesService({ request } as any);
      await approved('deleteOptimizationRule', () => svc.deleteOptimizationRule(PROFILE, {campaignOptimizationId:'OPT1'}));
      assertContract(request, 'ads.sp.optimizationRules.delete.v3', '/sp/rules/campaignOptimization/OPT1');
    });
    it('associateOptimizationRules -> POST /sp/campaigns/{campaignId}/optimizationRules', async () => {
      const request = mockRequest();
      const svc = new SponsoredProductsOptimizationRulesService({ request } as any);
      await approved('associateOptimizationRules', () => svc.associateOptimizationRules(PROFILE, {campaignId:'CAMPAIGN1',campaignOptimizationIds:['OPT1']}));
      assertContract(request, 'ads.sp.optimizationRules.associate.v3', '/sp/campaigns/CAMPAIGN1/optimizationRules');
    });
  });
}
