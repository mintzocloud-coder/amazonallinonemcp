import { describe, it, vi } from 'vitest';
import { PortfoliosService } from '../../src/ads/portfolios.js';
import { MID, PROFILE, assertContract, approved, mockRequest } from './harness.js';

export const COVERED_OP_IDS: string[] = [
  'ads.portfolios.list.v3', // covered by tests/ads-portfolios.test.ts
  'ads.portfolios.create.v3',
  'ads.portfolios.update.v3', // covered by tests/ads-portfolios.test.ts
  'ads.portfolios.budgetUsage.v3',
];

export function defineContractTests() {
  describe('portfolios http contract', () => {
    it('createPortfolios -> POST /portfolios', async () => {
      const request = mockRequest([{portfolioId:'P1'}], {portfolios:[{portfolioId:'P1',name:'x',state:'ENABLED'}]});
      const svc = new PortfoliosService({ request } as any);
      await approved('createPortfolios', () => svc.createPortfolios('PROFILE1', {portfolios:[{name:'x',state:'enabled'}]}));
      assertContract(request, 'ads.portfolios.create.v3', '/portfolios');
    });
    it('portfolioBudgetUsage -> POST /portfolios/budget/usage', async () => {
      const request = mockRequest();
      const svc = new PortfoliosService({ request } as any);
      await svc.portfolioBudgetUsage('PROFILE1');
      assertContract(request, 'ads.portfolios.budgetUsage.v3', '/portfolios/budget/usage');
    });
  });
}
