import { describe, it, vi } from 'vitest';
import { ShippingV2Service } from '../../src/domains/shipping-v2.js';
import { MID, PROFILE, assertContract, approved, mockRequest } from './harness.js';

export const COVERED_OP_IDS: string[] = [
  'shipping.getRates.v2',
  'shipping.directPurchaseShipment.v2',
  'shipping.purchaseShipment.v2',
  'shipping.oneClickShipment.v2',
  'shipping.getTracking.v2',
  'shipping.getShipmentDocuments.v2',
  'shipping.cancelShipment.v2',
  'shipping.getAdditionalInputs.v2',
  'shipping.getCarrierAccountFormInputs.v2',
  'shipping.getCarrierAccounts.v2',
  'shipping.createClaim.v2', // covered by tests/logistics-shipping-coverage.test.ts
  'shipping.submitNdrFeedback.v2', // covered by tests/logistics-shipping-coverage.test.ts
  'shipping.generateCollectionForm.v2',
  'shipping.getCollectionFormHistory.v2', // covered by tests/logistics-shipping-coverage.test.ts
  'shipping.getCollectionForm.v2', // covered by tests/logistics-shipping-coverage.test.ts
  'shipping.getUnmanifestedShipments.v2', // covered by tests/logistics-shipping-coverage.test.ts
  'shipping.linkCarrierAccount.v2', // covered by tests/logistics-shipping-coverage.test.ts
  'shipping.unlinkCarrierAccount.v2', // covered by tests/logistics-shipping-coverage.test.ts
  'shipping.getAccessPoints.v2', // covered by tests/logistics-shipping-coverage.test.ts
];

export function defineContractTests() {
  describe('shipping-v2 http contract', () => {
    it('getRates -> POST /shipping/v2/shipments/rates', async () => {
      const request = mockRequest();
      const svc = new ShippingV2Service({ request } as any);
      await svc.getRates('ATVPDKIKX0DER', {} as any);
      assertContract(request, 'shipping.getRates.v2', '/shipping/v2/shipments/rates');
    });
    it('directPurchaseShipment -> POST /shipping/v2/shipments/directPurchase', async () => {
      const request = mockRequest();
      const svc = new ShippingV2Service({ request } as any);
      await approved('directPurchaseShipment', () => svc.directPurchaseShipment('ATVPDKIKX0DER', {} as any));
      assertContract(request, 'shipping.directPurchaseShipment.v2', '/shipping/v2/shipments/directPurchase');
    });
    it('purchaseShipment -> POST /shipping/v2/shipments', async () => {
      const request = mockRequest();
      const svc = new ShippingV2Service({ request } as any);
      await approved('purchaseShipment', () => svc.purchaseShipment('ATVPDKIKX0DER', {} as any));
      assertContract(request, 'shipping.purchaseShipment.v2', '/shipping/v2/shipments');
    });
    it('oneClickShipment -> POST /shipping/v2/oneClickShipment', async () => {
      const request = mockRequest();
      const svc = new ShippingV2Service({ request } as any);
      await approved('oneClickShipment', () => svc.oneClickShipment('ATVPDKIKX0DER', {} as any));
      assertContract(request, 'shipping.oneClickShipment.v2', '/shipping/v2/oneClickShipment');
    });
    it('getTracking -> GET /shipping/v2/tracking', async () => {
      const request = mockRequest();
      const svc = new ShippingV2Service({ request } as any);
      await svc.getTracking('ATVPDKIKX0DER', {} as any);
      assertContract(request, 'shipping.getTracking.v2', '/shipping/v2/tracking');
    });
    it('getShipmentDocuments -> GET /shipping/v2/shipments/{shipmentId}/documents', async () => {
      const request = mockRequest();
      const svc = new ShippingV2Service({ request } as any);
      await svc.getShipmentDocuments('ATVPDKIKX0DER', 'SHIPMENT1');
      assertContract(request, 'shipping.getShipmentDocuments.v2', '/shipping/v2/shipments/SHIPMENT1/documents');
    });
    it('cancelShipment -> PUT /shipping/v2/shipments/{shipmentId}/cancel', async () => {
      const request = mockRequest();
      const svc = new ShippingV2Service({ request } as any);
      await approved('cancelShipment', () => svc.cancelShipment('ATVPDKIKX0DER', 'SHIPMENT1'));
      assertContract(request, 'shipping.cancelShipment.v2', '/shipping/v2/shipments/SHIPMENT1/cancel');
    });
    it('getAdditionalInputs -> GET /shipping/v2/shipments/additionalInputs/schema', async () => {
      const request = mockRequest();
      const svc = new ShippingV2Service({ request } as any);
      await svc.getAdditionalInputs('ATVPDKIKX0DER', {} as any);
      assertContract(request, 'shipping.getAdditionalInputs.v2', '/shipping/v2/shipments/additionalInputs/schema');
    });
    it('getCarrierAccountFormInputs -> GET /shipping/v2/carrierAccountFormInputs', async () => {
      const request = mockRequest();
      const svc = new ShippingV2Service({ request } as any);
      await svc.getCarrierAccountFormInputs('ATVPDKIKX0DER', {} as any);
      assertContract(request, 'shipping.getCarrierAccountFormInputs.v2', '/shipping/v2/carrierAccountFormInputs');
    });
    it('getCarrierAccounts -> PUT /shipping/v2/carrierAccounts', async () => {
      const request = mockRequest();
      const svc = new ShippingV2Service({ request } as any);
      await svc.getCarrierAccounts('ATVPDKIKX0DER', {} as any);
      assertContract(request, 'shipping.getCarrierAccounts.v2', '/shipping/v2/carrierAccounts');
    });
    it('generateCollectionForm -> POST /shipping/v2/collectionForms', async () => {
      const request = mockRequest();
      const svc = new ShippingV2Service({ request } as any);
      await approved('generateCollectionForm', () => svc.generateCollectionForm('ATVPDKIKX0DER', {} as any));
      assertContract(request, 'shipping.generateCollectionForm.v2', '/shipping/v2/collectionForms');
    });
  });
}
