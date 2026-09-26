import { describe, it, vi } from 'vitest';
import { FinancesV2024 } from '../../src/domains/finances-v2024.js';
import { MID, PROFILE, assertContract, approved, mockRequest } from './harness.js';

export const COVERED_OP_IDS: string[] = [
  'finances.listTransactions.v2024-06-19',
  'finances.listBalances.v2024-06-19', // covered by tests/finance-wallet-transfers.test.ts
  'finances.getSummary.v2024-06-19', // covered by tests/finance-wallet-transfers.test.ts
];

export function defineContractTests() {
  describe('finances-v2024 http contract', () => {
    it('listTransactions -> GET /finances/2024-06-19/transactions', async () => {
      const request = mockRequest();
      const svc = new FinancesV2024({ request } as any);
      await svc.listTransactions('ATVPDKIKX0DER', {});
      assertContract(request, 'finances.listTransactions.v2024-06-19', '/finances/2024-06-19/transactions');
    });
  });
}
