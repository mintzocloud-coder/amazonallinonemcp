import { describe, it, vi } from 'vitest';
import { InventoryService } from '../../src/domains/inventory.js';
import { MID, PROFILE, assertContract, approved, mockRequest } from './harness.js';

export const COVERED_OP_IDS: string[] = [
  'inventory.getInventorySummaries',
];

export function defineContractTests() {
  describe('inventory http contract', () => {
    it('getSummaries -> GET /fba/inventory/v1/summaries', async () => {
      const request = mockRequest();
      const svc = new InventoryService({ request } as any);
      await svc.getSummaries('ATVPDKIKX0DER');
      assertContract(request, 'inventory.getInventorySummaries', '/fba/inventory/v1/summaries');
    });
  });
}
