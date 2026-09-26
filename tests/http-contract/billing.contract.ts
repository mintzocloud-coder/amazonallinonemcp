import { describe, it, vi } from 'vitest';
import { BillingService } from '../../src/ads/billing.js';
import { MID, PROFILE, assertContract, approved, mockRequest } from './harness.js';

export const COVERED_OP_IDS: string[] = [
  'ads.billing.invoiceSummaries.list',
  'ads.billing.statuses',
  'ads.billing.notifications',
];

export function defineContractTests() {
  describe('billing http contract', () => {
    it('listInvoiceSummaries -> POST /invoiceSummaries/list', async () => {
      const request = mockRequest();
      const svc = new BillingService({ request } as any);
      await svc.listInvoiceSummaries('PROFILE1');
      assertContract(request, 'ads.billing.invoiceSummaries.list', '/invoiceSummaries/list');
    });
    it('billingStatuses -> POST /billing/statuses', async () => {
      const request = mockRequest();
      const svc = new BillingService({ request } as any);
      await svc.billingStatuses('PROFILE1');
      assertContract(request, 'ads.billing.statuses', '/billing/statuses');
    });
    it('billingNotifications -> POST /billing/notifications', async () => {
      const request = mockRequest();
      const svc = new BillingService({ request } as any);
      await svc.billingNotifications('PROFILE1');
      assertContract(request, 'ads.billing.notifications', '/billing/notifications');
    });
  });
}
