import { describe, it, vi } from 'vitest';
import { AwdService } from '../../src/domains/awd.js';
import { MID, PROFILE, assertContract, approved, mockRequest } from './harness.js';

export const COVERED_OP_IDS: string[] = [
  'awd.listInventory.2024-05-09',
  'awd.checkInboundEligibility.2024-05-09',
  'awd.createInbound.2024-05-09',
  'awd.getInbound.2024-05-09',
  'awd.updateInbound.2024-05-09',
  'awd.cancelInbound.2024-05-09',
  'awd.confirmInbound.2024-05-09',
  'awd.listInboundShipments.2024-05-09',
  'awd.getInboundShipment.2024-05-09',
  'awd.getInboundShipmentLabels.2024-05-09',
  'awd.getLabelPageTypes.2024-05-09',
  'awd.updateInboundShipmentTransportDetails.2024-05-09',
  'awd.listOutbounds.2024-05-09',
  'awd.createOutbound.2024-05-09',
  'awd.getOutbound.2024-05-09',
  'awd.updateOutbound.2024-05-09',
  'awd.confirmOutbound.2024-05-09',
  'awd.listReplenishmentOrders.2024-05-09',
  'awd.createReplenishmentOrder.2024-05-09',
  'awd.getReplenishmentOrder.2024-05-09',
  'awd.confirmReplenishmentOrder.2024-05-09',
];

export function defineContractTests() {
  describe('awd http contract', () => {
    it('listInventory -> GET /awd/2024-05-09/inventory', async () => {
      const request = mockRequest();
      const svc = new AwdService({ request } as any);
      await approved('listInventory', () => svc.listInventory('ATVPDKIKX0DER'));
      assertContract(request, 'awd.listInventory.2024-05-09', '/awd/2024-05-09/inventory');
    });
    it('checkInboundEligibility -> POST /awd/2024-05-09/inboundEligibility', async () => {
      const request = mockRequest();
      const svc = new AwdService({ request } as any);
      await approved('checkInboundEligibility', () => svc.checkInboundEligibility('ATVPDKIKX0DER', {} as any));
      assertContract(request, 'awd.checkInboundEligibility.2024-05-09', '/awd/2024-05-09/inboundEligibility');
    });
    it('createInbound -> POST /awd/2024-05-09/inboundOrders', async () => {
      const request = mockRequest({orderId:'ORDER1'});
      const svc = new AwdService({ request } as any);
      await approved('createInbound', () => svc.createInbound('ATVPDKIKX0DER', {} as any));
      assertContract(request, 'awd.createInbound.2024-05-09', '/awd/2024-05-09/inboundOrders');
    });
    it('getInbound -> GET /awd/2024-05-09/inboundOrders/{orderId}', async () => {
      const request = mockRequest();
      const svc = new AwdService({ request } as any);
      await approved('getInbound', () => svc.getInbound('ATVPDKIKX0DER', 'ORDER1'));
      assertContract(request, 'awd.getInbound.2024-05-09', '/awd/2024-05-09/inboundOrders/ORDER1');
    });
    it('updateInbound -> PUT /awd/2024-05-09/inboundOrders/{orderId}', async () => {
      const request = mockRequest();
      const svc = new AwdService({ request } as any);
      await approved('updateInbound', () => svc.updateInbound('ATVPDKIKX0DER', 'ORDER1', {} as any));
      assertContract(request, 'awd.updateInbound.2024-05-09', '/awd/2024-05-09/inboundOrders/ORDER1');
    });
    it('cancelInbound -> POST /awd/2024-05-09/inboundOrders/{orderId}/cancellation', async () => {
      const request = mockRequest();
      const svc = new AwdService({ request } as any);
      await approved('cancelInbound', () => svc.cancelInbound('ATVPDKIKX0DER', 'ORDER1'));
      assertContract(request, 'awd.cancelInbound.2024-05-09', '/awd/2024-05-09/inboundOrders/ORDER1/cancellation');
    });
    it('confirmInbound -> POST /awd/2024-05-09/inboundOrders/{orderId}/confirmation', async () => {
      const request = mockRequest();
      const svc = new AwdService({ request } as any);
      await approved('confirmInbound', () => svc.confirmInbound('ATVPDKIKX0DER', 'ORDER1'));
      assertContract(request, 'awd.confirmInbound.2024-05-09', '/awd/2024-05-09/inboundOrders/ORDER1/confirmation');
    });
    it('listInboundShipments -> GET /awd/2024-05-09/inboundShipments', async () => {
      const request = mockRequest();
      const svc = new AwdService({ request } as any);
      await approved('listInboundShipments', () => svc.listInboundShipments('ATVPDKIKX0DER'));
      assertContract(request, 'awd.listInboundShipments.2024-05-09', '/awd/2024-05-09/inboundShipments');
    });
    it('getInboundShipment -> GET /awd/2024-05-09/inboundShipments/{shipmentId}', async () => {
      const request = mockRequest();
      const svc = new AwdService({ request } as any);
      await approved('getInboundShipment', () => svc.getInboundShipment('ATVPDKIKX0DER', 'SHIPMENT1'));
      assertContract(request, 'awd.getInboundShipment.2024-05-09', '/awd/2024-05-09/inboundShipments/SHIPMENT1');
    });
    it('getInboundShipmentLabels -> GET /awd/2024-05-09/inboundShipments/{shipmentId}/labels', async () => {
      const request = mockRequest();
      const svc = new AwdService({ request } as any);
      await approved('getInboundShipmentLabels', () => svc.getInboundShipmentLabels('ATVPDKIKX0DER', 'SHIPMENT1'));
      assertContract(request, 'awd.getInboundShipmentLabels.2024-05-09', '/awd/2024-05-09/inboundShipments/SHIPMENT1/labels');
    });
    it('getLabelPageTypes -> GET /awd/2024-05-09/inboundShipments/{shipmentId}/labelPageTypes', async () => {
      const request = mockRequest();
      const svc = new AwdService({ request } as any);
      await approved('getLabelPageTypes', () => svc.getLabelPageTypes('ATVPDKIKX0DER', 'SHIPMENT1'));
      assertContract(request, 'awd.getLabelPageTypes.2024-05-09', '/awd/2024-05-09/inboundShipments/SHIPMENT1/labelPageTypes');
    });
    it('updateInboundShipmentTransport -> PUT /awd/2024-05-09/inboundShipments/{shipmentId}/transport', async () => {
      const request = mockRequest();
      const svc = new AwdService({ request } as any);
      await approved('updateInboundShipmentTransport', () => svc.updateInboundShipmentTransport('ATVPDKIKX0DER', 'SHIPMENT1', {} as any));
      assertContract(request, 'awd.updateInboundShipmentTransportDetails.2024-05-09', '/awd/2024-05-09/inboundShipments/SHIPMENT1/transport');
    });
    it('listOutbounds -> GET /awd/2024-05-09/outboundOrders', async () => {
      const request = mockRequest();
      const svc = new AwdService({ request } as any);
      await approved('listOutbounds', () => svc.listOutbounds('ATVPDKIKX0DER'));
      assertContract(request, 'awd.listOutbounds.2024-05-09', '/awd/2024-05-09/outboundOrders');
    });
    it('createOutbound -> POST /awd/2024-05-09/outboundOrders', async () => {
      const request = mockRequest({orderId:'ORDER1'});
      const svc = new AwdService({ request } as any);
      await approved('createOutbound', () => svc.createOutbound('ATVPDKIKX0DER', {} as any));
      assertContract(request, 'awd.createOutbound.2024-05-09', '/awd/2024-05-09/outboundOrders');
    });
    it('getOutbound -> GET /awd/2024-05-09/outboundOrders/{orderId}', async () => {
      const request = mockRequest();
      const svc = new AwdService({ request } as any);
      await approved('getOutbound', () => svc.getOutbound('ATVPDKIKX0DER', 'ORDER1'));
      assertContract(request, 'awd.getOutbound.2024-05-09', '/awd/2024-05-09/outboundOrders/ORDER1');
    });
    it('updateOutbound -> PUT /awd/2024-05-09/outboundOrders/{orderId}', async () => {
      const request = mockRequest();
      const svc = new AwdService({ request } as any);
      await approved('updateOutbound', () => svc.updateOutbound('ATVPDKIKX0DER', 'ORDER1', {} as any));
      assertContract(request, 'awd.updateOutbound.2024-05-09', '/awd/2024-05-09/outboundOrders/ORDER1');
    });
    it('confirmOutbound -> POST /awd/2024-05-09/outboundOrders/{orderId}/confirmation', async () => {
      const request = mockRequest();
      const svc = new AwdService({ request } as any);
      await approved('confirmOutbound', () => svc.confirmOutbound('ATVPDKIKX0DER', 'ORDER1'));
      assertContract(request, 'awd.confirmOutbound.2024-05-09', '/awd/2024-05-09/outboundOrders/ORDER1/confirmation');
    });
    it('listReplenishmentOrders -> GET /awd/2024-05-09/replenishmentOrders', async () => {
      const request = mockRequest();
      const svc = new AwdService({ request } as any);
      await approved('listReplenishmentOrders', () => svc.listReplenishmentOrders('ATVPDKIKX0DER'));
      assertContract(request, 'awd.listReplenishmentOrders.2024-05-09', '/awd/2024-05-09/replenishmentOrders');
    });
    it('createReplenishmentOrder -> POST /awd/2024-05-09/replenishmentOrders', async () => {
      const request = mockRequest({orderId:'ORDER1'});
      const svc = new AwdService({ request } as any);
      await approved('createReplenishmentOrder', () => svc.createReplenishmentOrder('ATVPDKIKX0DER', {} as any));
      assertContract(request, 'awd.createReplenishmentOrder.2024-05-09', '/awd/2024-05-09/replenishmentOrders');
    });
    it('getReplenishmentOrder -> GET /awd/2024-05-09/replenishmentOrders/{orderId}', async () => {
      const request = mockRequest();
      const svc = new AwdService({ request } as any);
      await approved('getReplenishmentOrder', () => svc.getReplenishmentOrder('ATVPDKIKX0DER', 'ORDER1'));
      assertContract(request, 'awd.getReplenishmentOrder.2024-05-09', '/awd/2024-05-09/replenishmentOrders/ORDER1');
    });
    it('confirmReplenishmentOrder -> POST /awd/2024-05-09/replenishmentOrders/{orderId}/confirmation', async () => {
      const request = mockRequest();
      const svc = new AwdService({ request } as any);
      await approved('confirmReplenishmentOrder', () => svc.confirmReplenishmentOrder('ATVPDKIKX0DER', 'ORDER1'));
      assertContract(request, 'awd.confirmReplenishmentOrder.2024-05-09', '/awd/2024-05-09/replenishmentOrders/ORDER1/confirmation');
    });
  });
}
