import { describe, it, vi } from 'vitest';
import { AplusService } from '../../src/domains/aplus.js';
import { MID, PROFILE, assertContract, approved, mockRequest } from './harness.js';

export const COVERED_OP_IDS: string[] = [
  'aplus.searchContentDocuments.2020-11-01',
  'aplus.getContentDocument.2020-11-01',
  'aplus.listContentDocumentAsinRelations.2020-11-01',
  'aplus.createContentDocument.2020-11-01',
  'aplus.updateContentDocument.2020-11-01',
  'aplus.postContentDocumentAsinRelations.2020-11-01',
  'aplus.postContentDocumentApprovalSubmission.2020-11-01',
  'aplus.validateContentAsinValidations.2020-11-01', // covered by tests/engagement-new-tools.test.ts
  'aplus.listContentPublishRecords.2020-11-01', // covered by tests/engagement-new-tools.test.ts
  'aplus.suspendContentDocumentSubmissions.2020-11-01',
];

export function defineContractTests() {
  describe('aplus http contract', () => {
    it('search -> GET /aplus/2020-11-01/contentDocuments', async () => {
      const request = mockRequest();
      const svc = new AplusService({ request } as any);
      await svc.search('ATVPDKIKX0DER');
      assertContract(request, 'aplus.searchContentDocuments.2020-11-01', '/aplus/2020-11-01/contentDocuments');
    });
    it('get -> GET /aplus/2020-11-01/contentDocuments/{key}', async () => {
      const request = mockRequest();
      const svc = new AplusService({ request } as any);
      await svc.get('ATVPDKIKX0DER', 'KEY1');
      assertContract(request, 'aplus.getContentDocument.2020-11-01', '/aplus/2020-11-01/contentDocuments/KEY1');
    });
    it('listAsins -> GET /aplus/2020-11-01/contentDocuments/{key}/asins', async () => {
      const request = mockRequest();
      const svc = new AplusService({ request } as any);
      await svc.listAsins('ATVPDKIKX0DER', 'KEY1');
      assertContract(request, 'aplus.listContentDocumentAsinRelations.2020-11-01', '/aplus/2020-11-01/contentDocuments/KEY1/asins');
    });
    it('create -> POST /aplus/2020-11-01/contentDocuments', async () => {
      const request = mockRequest({contentReferenceKey:'CRK1'});
      const svc = new AplusService({ request } as any);
      await approved('create', () => svc.create('ATVPDKIKX0DER', {} as any));
      assertContract(request, 'aplus.createContentDocument.2020-11-01', '/aplus/2020-11-01/contentDocuments');
    });
    it('update -> POST /aplus/2020-11-01/contentDocuments/{key}', async () => {
      const request = mockRequest();
      const svc = new AplusService({ request } as any);
      await approved('update', () => svc.update('ATVPDKIKX0DER', 'KEY1', {} as any));
      assertContract(request, 'aplus.updateContentDocument.2020-11-01', '/aplus/2020-11-01/contentDocuments/KEY1');
    });
    it('setAsins -> POST /aplus/2020-11-01/contentDocuments/{key}/asins', async () => {
      const request = mockRequest();
      const svc = new AplusService({ request } as any);
      await approved('setAsins', () => svc.setAsins('ATVPDKIKX0DER', 'KEY1', ['ASIN1']));
      assertContract(request, 'aplus.postContentDocumentAsinRelations.2020-11-01', '/aplus/2020-11-01/contentDocuments/KEY1/asins');
    });
    it('submitApproval -> POST /aplus/2020-11-01/contentDocuments/{key}/approvalSubmissions', async () => {
      const request = mockRequest();
      const svc = new AplusService({ request } as any);
      await approved('submitApproval', () => svc.submitApproval('ATVPDKIKX0DER', 'KEY1'));
      assertContract(request, 'aplus.postContentDocumentApprovalSubmission.2020-11-01', '/aplus/2020-11-01/contentDocuments/KEY1/approvalSubmissions');
    });
    it('suspendContent -> POST /aplus/2020-11-01/contentDocuments/{key}/suspendSubmissions', async () => {
      const request = mockRequest();
      const svc = new AplusService({ request } as any);
      await approved('suspendContent', () => svc.suspendContent('ATVPDKIKX0DER', 'KEY1'));
      assertContract(request, 'aplus.suspendContentDocumentSubmissions.2020-11-01', '/aplus/2020-11-01/contentDocuments/KEY1/suspendSubmissions');
    });
  });
}
