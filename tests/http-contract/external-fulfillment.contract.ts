import { describe, it, vi } from 'vitest';
import { ExternalFulfillmentService } from '../../src/domains/external-fulfillment.js';
import { MID, PROFILE, assertContract, approved, mockRequest } from './harness.js';

export const COVERED_OP_IDS: string[] = [
  'externalFulfillment.getShipments.2024-09-11',
  'externalFulfillment.getShipment.2024-09-11',
  'externalFulfillment.processShipment.2024-09-11',
  'externalFulfillment.createPackages.2024-09-11',
  'externalFulfillment.updatePackage.2024-09-11',
  'externalFulfillment.updatePackageStatus.2024-09-11',
  'externalFulfillment.retrieveShippingOptions.2024-09-11',
  'externalFulfillment.generateShipLabels.2024-09-11',
  'externalFulfillment.batchInventory.2024-09-11',
  'externalFulfillment.listReturns.2024-09-11',
  'externalFulfillment.getReturn.2024-09-11',
];

export function defineContractTests() {
  describe('external-fulfillment http contract', () => {
    it('listShipments -> GET /externalFulfillment/2024-09-11/shipments', async () => {
      const request = mockRequest();
      const svc = new ExternalFulfillmentService({ request } as any);
      await svc.listShipments('ATVPDKIKX0DER');
      assertContract(request, 'externalFulfillment.getShipments.2024-09-11', '/externalFulfillment/2024-09-11/shipments');
    });
    it('getShipment -> GET /externalFulfillment/2024-09-11/shipments/{shipmentId}', async () => {
      const request = mockRequest();
      const svc = new ExternalFulfillmentService({ request } as any);
      await svc.getShipment('ATVPDKIKX0DER', 'SHIPMENT1');
      assertContract(request, 'externalFulfillment.getShipment.2024-09-11', '/externalFulfillment/2024-09-11/shipments/SHIPMENT1');
    });
    it('processShipment -> POST /externalFulfillment/2024-09-11/shipments/{shipmentId}', async () => {
      const request = mockRequest();
      const svc = new ExternalFulfillmentService({ request } as any);
      await approved('processShipment', () => svc.processShipment('ATVPDKIKX0DER', 'SHIPMENT1', {} as any, {} as any));
      assertContract(request, 'externalFulfillment.processShipment.2024-09-11', '/externalFulfillment/2024-09-11/shipments/SHIPMENT1');
    });
    it('createPackages -> POST /externalFulfillment/2024-09-11/shipments/{shipmentId}/packages', async () => {
      const request = mockRequest();
      const svc = new ExternalFulfillmentService({ request } as any);
      await approved('createPackages', () => svc.createPackages('ATVPDKIKX0DER', 'SHIPMENT1', {} as any));
      assertContract(request, 'externalFulfillment.createPackages.2024-09-11', '/externalFulfillment/2024-09-11/shipments/SHIPMENT1/packages');
    });
    it('updatePackage -> PUT /externalFulfillment/2024-09-11/shipments/{shipmentId}/packages/{packageId}', async () => {
      const request = mockRequest();
      const svc = new ExternalFulfillmentService({ request } as any);
      await approved('updatePackage', () => svc.updatePackage('ATVPDKIKX0DER', 'SHIPMENT1', 'PACKAGE1', {} as any));
      assertContract(request, 'externalFulfillment.updatePackage.2024-09-11', '/externalFulfillment/2024-09-11/shipments/SHIPMENT1/packages/PACKAGE1');
    });
    it('updatePackageStatus -> PATCH /externalFulfillment/2024-09-11/shipments/{shipmentId}/packages/{packageId}', async () => {
      const request = mockRequest();
      const svc = new ExternalFulfillmentService({ request } as any);
      await approved('updatePackageStatus', () => svc.updatePackageStatus('ATVPDKIKX0DER', 'SHIPMENT1', 'PACKAGE1', {} as any));
      assertContract(request, 'externalFulfillment.updatePackageStatus.2024-09-11', '/externalFulfillment/2024-09-11/shipments/SHIPMENT1/packages/PACKAGE1');
    });
    it('retrieveShippingOptions -> GET /externalFulfillment/2024-09-11/shipments/{shipmentId}/shippingOptions', async () => {
      const request = mockRequest();
      const svc = new ExternalFulfillmentService({ request } as any);
      await svc.retrieveShippingOptions('ATVPDKIKX0DER', 'SHIPMENT1');
      assertContract(request, 'externalFulfillment.retrieveShippingOptions.2024-09-11', '/externalFulfillment/2024-09-11/shipments/SHIPMENT1/shippingOptions');
    });
    it('generateShipLabels -> PUT /externalFulfillment/2024-09-11/shipments/{shipmentId}/shipLabels', async () => {
      const request = mockRequest();
      const svc = new ExternalFulfillmentService({ request } as any);
      await approved('generateShipLabels', () => svc.generateShipLabels('ATVPDKIKX0DER', 'SHIPMENT1', {} as any));
      assertContract(request, 'externalFulfillment.generateShipLabels.2024-09-11', '/externalFulfillment/2024-09-11/shipments/SHIPMENT1/shipLabels');
    });
    it('batchInventory -> POST /externalFulfillment/inventory/2024-09-11/inventories', async () => {
      const request = mockRequest();
      const svc = new ExternalFulfillmentService({ request } as any);
      await approved('batchInventory', () => svc.batchInventory('ATVPDKIKX0DER', {} as any));
      assertContract(request, 'externalFulfillment.batchInventory.2024-09-11', '/externalFulfillment/inventory/2024-09-11/inventories');
    });
    it('listReturns -> GET /externalFulfillment/2024-09-11/returns', async () => {
      const request = mockRequest();
      const svc = new ExternalFulfillmentService({ request } as any);
      await svc.listReturns('ATVPDKIKX0DER');
      assertContract(request, 'externalFulfillment.listReturns.2024-09-11', '/externalFulfillment/2024-09-11/returns');
    });
    it('getReturn -> GET /externalFulfillment/2024-09-11/returns/{returnId}', async () => {
      const request = mockRequest();
      const svc = new ExternalFulfillmentService({ request } as any);
      await svc.getReturn('ATVPDKIKX0DER', 'RETURN1');
      assertContract(request, 'externalFulfillment.getReturn.2024-09-11', '/externalFulfillment/2024-09-11/returns/RETURN1');
    });
  });
}
