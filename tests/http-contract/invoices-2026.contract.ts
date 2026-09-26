import { describe, it, vi } from 'vitest';
import { Invoices2026Service } from '../../src/domains/invoices-2026.js';
import { MID, PROFILE, assertContract, approved, mockRequest } from './harness.js';

export const COVERED_OP_IDS: string[] = [
  'invoices.getInvoiceHeaders.2026-06-25',
  'invoices.getInvoice.2026-06-25',
];

export function defineContractTests() {
  describe('invoices-2026 http contract', () => {
    it('getHeaders -> GET /finances/invoices/2026-06-25/invoices', async () => {
      const request = mockRequest();
      const svc = new Invoices2026Service({ request } as any);
      await svc.getHeaders('ATVPDKIKX0DER');
      assertContract(request, 'invoices.getInvoiceHeaders.2026-06-25', '/finances/invoices/2026-06-25/invoices');
    });
    it('getInvoice -> GET /finances/invoices/2026-06-25/invoices/{invoiceIdentifier}', async () => {
      const request = mockRequest();
      const svc = new Invoices2026Service({ request } as any);
      await svc.getInvoice('ATVPDKIKX0DER', 'INVOICEIDENTIFIER1');
      assertContract(request, 'invoices.getInvoice.2026-06-25', '/finances/invoices/2026-06-25/invoices/INVOICEIDENTIFIER1');
    });
  });
}
