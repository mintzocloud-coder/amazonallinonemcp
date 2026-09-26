import { describe, it, vi } from 'vitest';
import { MerchantFulfillmentService } from '../../src/domains/merchant-fulfillment.js';
import { MID, PROFILE, assertContract, approved, mockRequest } from './harness.js';

export const COVERED_OP_IDS: string[] = [
  'merchantFulfillment.getEligibleShipmentServices.v0',
  'merchantFulfillment.getAdditionalSellerInputs.v0',
  'merchantFulfillment.createShipment.v0',
  'merchantFulfillment.getShipment.v0',
  'merchantFulfillment.cancelShipment.v0',
];

export function defineContractTests() {
  describe('merchant-fulfillment http contract', () => {
    it('eligibleServices -> POST /mfn/v0/eligibleShippingServices', async () => {
      const request = mockRequest();
      const svc = new MerchantFulfillmentService({ request } as any);
      await svc.eligibleServices('ATVPDKIKX0DER', {} as any);
      assertContract(request, 'merchantFulfillment.getEligibleShipmentServices.v0', '/mfn/v0/eligibleShippingServices');
    });
    it('additionalSellerInputs -> POST /mfn/v0/additionalSellerInputs', async () => {
      const request = mockRequest();
      const svc = new MerchantFulfillmentService({ request } as any);
      await svc.additionalSellerInputs('ATVPDKIKX0DER', {} as any);
      assertContract(request, 'merchantFulfillment.getAdditionalSellerInputs.v0', '/mfn/v0/additionalSellerInputs');
    });
    it('createShipment -> POST /mfn/v0/shipments', async () => {
      const request = mockRequest();
      const svc = new MerchantFulfillmentService({ request } as any);
      await approved('createShipment', () => svc.createShipment('ATVPDKIKX0DER', {} as any));
      assertContract(request, 'merchantFulfillment.createShipment.v0', '/mfn/v0/shipments');
    });
    it('getShipment -> GET /mfn/v0/shipments/{shipmentId}', async () => {
      const request = mockRequest();
      const svc = new MerchantFulfillmentService({ request } as any);
      await svc.getShipment('ATVPDKIKX0DER', 'SHIPMENT1');
      assertContract(request, 'merchantFulfillment.getShipment.v0', '/mfn/v0/shipments/SHIPMENT1');
    });
    it('cancelShipment -> DELETE /mfn/v0/shipments/{shipmentId}', async () => {
      const request = mockRequest();
      const svc = new MerchantFulfillmentService({ request } as any);
      await approved('cancelShipment', () => svc.cancelShipment('ATVPDKIKX0DER', 'SHIPMENT1'));
      assertContract(request, 'merchantFulfillment.cancelShipment.v0', '/mfn/v0/shipments/SHIPMENT1');
    });
  });
}
