import { describe, it, vi } from 'vitest';
import { PromotionsService } from '../../src/domains/promotions.js';
import { MID, PROFILE, assertContract, approved, mockRequest } from './harness.js';

export const COVERED_OP_IDS: string[] = [
  'promotions.searchPromotions.2025-12-01', // covered by tests/promotions.test.ts
  'promotions.getPromotion.2025-12-01', // covered by tests/promotions.test.ts
  'promotions.getSelection.2025-12-01', // covered by tests/promotions.test.ts
];

export function defineContractTests() {
  describe('promotions http contract', () => {
  });
}
