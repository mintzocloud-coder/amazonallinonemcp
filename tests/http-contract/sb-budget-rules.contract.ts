import { describe, it, vi } from 'vitest';
import { SponsoredBrandsBudgetRulesService } from '../../src/ads/sb-budget-rules.js';
import { MID, PROFILE, assertContract, approved, mockRequest } from './harness.js';

export const COVERED_OP_IDS: string[] = [
  'ads.sb.budgetRules.create', // covered by tests/ads-sb-budget-rules.test.ts
  'ads.sb.budgetRules.list',
  'ads.sb.budgetRules.get',
];

export function defineContractTests() {
  describe('sb-budget-rules http contract', () => {
    it('listBudgetRules -> GET /sb/budgetRules', async () => {
      const request = mockRequest();
      const svc = new SponsoredBrandsBudgetRulesService({ request } as any);
      await svc.listBudgetRules('PROFILE1');
      assertContract(request, 'ads.sb.budgetRules.list', '/sb/budgetRules');
    });
    it('getBudgetRule -> GET /sb/budgetRules/{budgetRuleId}', async () => {
      const request = mockRequest();
      const svc = new SponsoredBrandsBudgetRulesService({ request } as any);
      await svc.getBudgetRule('PROFILE1', 'BUDGETRULE1');
      assertContract(request, 'ads.sb.budgetRules.get', '/sb/budgetRules/BUDGETRULE1');
    });
  });
}
