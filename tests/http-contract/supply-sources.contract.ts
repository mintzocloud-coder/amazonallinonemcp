import { describe, it, vi } from 'vitest';
import { SupplySourcesService } from '../../src/domains/supply-sources.js';
import { MID, PROFILE, assertContract, approved, mockRequest } from './harness.js';

export const COVERED_OP_IDS: string[] = [
  'supplySources.getSupplySources.2020-07-01',
  'supplySources.getSupplySource.2020-07-01',
  'supplySources.createSupplySource.2020-07-01',
  'supplySources.updateSupplySource.2020-07-01',
  'supplySources.updateSupplySourceStatus.2020-07-01',
  'supplySources.archiveSupplySource.2020-07-01',
];

export function defineContractTests() {
  describe('supply-sources http contract', () => {
    it('list -> GET /supplySources/2020-07-01/supplySources', async () => {
      const request = mockRequest();
      const svc = new SupplySourcesService({ request } as any);
      await svc.list('ATVPDKIKX0DER');
      assertContract(request, 'supplySources.getSupplySources.2020-07-01', '/supplySources/2020-07-01/supplySources');
    });
    it('get -> GET /supplySources/2020-07-01/supplySources/{id}', async () => {
      const request = mockRequest();
      const svc = new SupplySourcesService({ request } as any);
      await svc.get('ATVPDKIKX0DER', 'ID1');
      assertContract(request, 'supplySources.getSupplySource.2020-07-01', '/supplySources/2020-07-01/supplySources/ID1');
    });
    it('create -> POST /supplySources/2020-07-01/supplySources', async () => {
      const request = mockRequest({supplySourceId:'SS1'});
      const svc = new SupplySourcesService({ request } as any);
      await approved('create', () => svc.create('ATVPDKIKX0DER', {} as any));
      assertContract(request, 'supplySources.createSupplySource.2020-07-01', '/supplySources/2020-07-01/supplySources');
    });
    it('update -> PUT /supplySources/2020-07-01/supplySources/{id}', async () => {
      const request = mockRequest();
      const svc = new SupplySourcesService({ request } as any);
      await approved('update', () => svc.update('ATVPDKIKX0DER', 'ID1', {} as any));
      assertContract(request, 'supplySources.updateSupplySource.2020-07-01', '/supplySources/2020-07-01/supplySources/ID1');
    });
    it('updateStatus -> PUT /supplySources/2020-07-01/supplySources/{id}/status', async () => {
      const request = mockRequest();
      const svc = new SupplySourcesService({ request } as any);
      await approved('updateStatus', () => svc.updateStatus('ATVPDKIKX0DER', 'ID1', {} as any));
      assertContract(request, 'supplySources.updateSupplySourceStatus.2020-07-01', '/supplySources/2020-07-01/supplySources/ID1/status');
    });
    it('archive -> DELETE /supplySources/2020-07-01/supplySources/{id}', async () => {
      const request = mockRequest();
      const svc = new SupplySourcesService({ request } as any);
      await approved('archive', () => svc.archive('ATVPDKIKX0DER', 'ID1'));
      assertContract(request, 'supplySources.archiveSupplySource.2020-07-01', '/supplySources/2020-07-01/supplySources/ID1');
    });
  });
}
