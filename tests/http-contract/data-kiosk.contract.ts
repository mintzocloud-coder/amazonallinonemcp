import { describe, it, vi } from 'vitest';
import { DataKioskService } from '../../src/domains/data-kiosk.js';
import { MID, PROFILE, assertContract, approved, mockRequest } from './harness.js';

export const COVERED_OP_IDS: string[] = [
  'dataKiosk.createQuery', // covered by tests/fixed-tools-verification.test.ts
  'dataKiosk.getQuery',
  'dataKiosk.listQueries',
  'dataKiosk.cancelQuery', // covered by tests/engagement-new-tools.test.ts
  'dataKiosk.getDocument', // covered by tests/engagement-new-tools.test.ts
];

export function defineContractTests() {
  describe('data-kiosk http contract', () => {
    it('get -> GET /dataKiosk/2023-11-15/queries/{queryId}', async () => {
      const request = mockRequest();
      const svc = new DataKioskService({ request } as any);
      await svc.get('ATVPDKIKX0DER', 'QUERY1');
      assertContract(request, 'dataKiosk.getQuery', '/dataKiosk/2023-11-15/queries/QUERY1');
    });
    it('list -> GET /dataKiosk/2023-11-15/queries', async () => {
      const request = mockRequest();
      const svc = new DataKioskService({ request } as any);
      await svc.list('ATVPDKIKX0DER');
      assertContract(request, 'dataKiosk.listQueries', '/dataKiosk/2023-11-15/queries');
    });
  });
}
