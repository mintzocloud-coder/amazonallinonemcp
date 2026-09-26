import { describe, it, vi } from 'vitest';
import { TransfersService } from '../../src/domains/transfers.js';
import { MID, PROFILE, assertContract, approved, mockRequest } from './harness.js';

export const COVERED_OP_IDS: string[] = [
  'transfers.listPayouts', // covered by tests/finance-wallet-transfers.test.ts
  'transfers.getPayoutPaymentMethods', // covered by tests/finance-wallet-transfers.test.ts
  'transfers.listExpectedPayouts', // covered by tests/finance-wallet-transfers.test.ts
  'transfers.initiatePayout', // covered by tests/finance-wallet-transfers.test.ts
];

export function defineContractTests() {
  describe('transfers http contract', () => {
  });
}
