import { describe, it, vi } from 'vitest';
import { ReportsService } from '../../src/domains/reports.js';
import { MID, PROFILE, assertContract, approved, mockRequest } from './harness.js';

export const COVERED_OP_IDS: string[] = [
  'reports.getReports',
  'reports.createReport', // covered by tests/fixed-tools-verification.test.ts
  'reports.getReport',
  'reports.cancelReport',
  'reports.getReportDocument',
  'reports.getReportSchedules', // covered by tests/finance-wallet-transfers.test.ts
  'reports.createReportSchedule', // covered by tests/finance-wallet-transfers.test.ts
  'reports.getReportSchedule', // covered by tests/finance-wallet-transfers.test.ts
  'reports.cancelReportSchedule', // covered by tests/finance-wallet-transfers.test.ts
];

export function defineContractTests() {
  describe('reports http contract', () => {
    it('list -> GET /reports/2021-06-30/reports', async () => {
      const request = mockRequest();
      const svc = new ReportsService({ request } as any, {} as any, 'SELLER1');
      await svc.list('ATVPDKIKX0DER', {reportTypes:['GET_FLAT_FILE_ALL_ORDERS_DATA_BY_ORDER_DATE_GENERAL']});
      assertContract(request, 'reports.getReports', '/reports/2021-06-30/reports');
    });
    it('status -> GET /reports/2021-06-30/reports/{reportId}', async () => {
      const request = mockRequest();
      const svc = new ReportsService({ request } as any, {} as any, 'SELLER1');
      await svc.status('ATVPDKIKX0DER', 'REPORT1');
      assertContract(request, 'reports.getReport', '/reports/2021-06-30/reports/REPORT1');
    });
    it('cancel -> DELETE /reports/2021-06-30/reports/{reportId}', async () => {
      const request = mockRequest();
      const svc = new ReportsService({ request } as any, {} as any, 'SELLER1');
      await approved('cancel', () => svc.cancel('ATVPDKIKX0DER', 'REPORT1'));
      assertContract(request, 'reports.cancelReport', '/reports/2021-06-30/reports/REPORT1');
    });
    it('document -> GET /reports/2021-06-30/documents/{documentId}', async () => {
      const request = mockRequest();
      const svc = new ReportsService({ request } as any, {} as any, 'SELLER1');
      await svc.document('ATVPDKIKX0DER', 'DOCUMENT1');
      assertContract(request, 'reports.getReportDocument', '/reports/2021-06-30/documents/DOCUMENT1');
    });
  });
}
