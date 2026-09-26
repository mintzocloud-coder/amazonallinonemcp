import { describe, it, vi } from 'vitest';
import { FbaInboundV2024 } from '../../src/domains/fba-inbound-v2024.js';
import { MID, PROFILE, assertContract, approved, mockRequest } from './harness.js';

export const COVERED_OP_IDS: string[] = [
  'fbaInbound.listInboundPlans.2024-03-20',
  'fbaInbound.getInboundPlan.2024-03-20',
  'fbaInbound.createInboundPlan.2024-03-20',
  'fbaInbound.getShipment.2024-03-20',
  'fbaInbound.cancelInboundPlan.2024-03-20',
  'fbaInbound.updateInboundPlanName.2024-03-20',
  'fbaInbound.listInboundPlanItems.2024-03-20',
  'fbaInbound.setPackingInformation.2024-03-20',
  'fbaInbound.listPackingOptions.2024-03-20',
  'fbaInbound.generatePackingOptions.2024-03-20',
  'fbaInbound.confirmPackingOption.2024-03-20',
  'fbaInbound.listPackingGroupBoxes.2024-03-20',
  'fbaInbound.listPlacementOptions.2024-03-20',
  'fbaInbound.generatePlacementOptions.2024-03-20',
  'fbaInbound.confirmPlacementOption.2024-03-20',
  'fbaInbound.listTransportationOptions.2024-03-20',
  'fbaInbound.generateTransportationOptions.2024-03-20',
  'fbaInbound.confirmTransportationOptions.2024-03-20',
  'fbaInbound.listPrepDetails.2024-03-20',
  'fbaInbound.setPrepDetails.2024-03-20', // covered by tests/logistics-fba-coverage.test.ts
  'fbaInbound.listItemComplianceDetails.2024-03-20',
  'fbaInbound.updateItemComplianceDetails.2024-03-20', // covered by tests/logistics-fba-coverage.test.ts
  'fbaInbound.listShipmentItems.2024-03-20',
  'fbaInbound.listShipmentBoxes.2024-03-20',
  'fbaInbound.listShipmentPallets.2024-03-20',
  'fbaInbound.updateShipmentName.2024-03-20',
  'fbaInbound.updateShipmentSourceAddress.2024-03-20',
  'fbaInbound.updateShipmentTrackingDetails.2024-03-20',
  'fbaInbound.createMarketplaceItemLabels.2024-03-20', // covered by tests/logistics-fba-coverage.test.ts
  'fbaInbound.getInboundOperationStatus.2024-03-20',
  'fbaInbound.listDeliveryWindowOptions.2024-03-20',
  'fbaInbound.generateDeliveryWindowOptions.2024-03-20',
  'fbaInbound.confirmDeliveryWindowOptions.2024-03-20',
  'fbaInbound.listInboundPlanBoxes.2024-03-20',
  'fbaInbound.listInboundPlanPallets.2024-03-20',
  'fbaInbound.listPackingGroupItems.2024-03-20',
  'fbaInbound.generateShipmentContentUpdatePreviews.2024-03-20',
  'fbaInbound.listShipmentContentUpdatePreviews.2024-03-20',
  'fbaInbound.getShipmentContentUpdatePreview.2024-03-20',
  'fbaInbound.confirmShipmentContentUpdatePreview.2024-03-20',
  'fbaInbound.generateSelfShipAppointmentSlots.2024-03-20',
  'fbaInbound.getSelfShipAppointmentSlots.2024-03-20',
  'fbaInbound.scheduleSelfShipAppointment.2024-03-20',
  'fbaInbound.cancelSelfShipAppointment.2024-03-20',
  'fbaInbound.getDeliveryChallanDocument.2024-03-20',
];

export function defineContractTests() {
  describe('fba-inbound-v2024 http contract', () => {
    it('list -> GET /inbound/fba/2024-03-20/inboundPlans', async () => {
      const request = mockRequest({operationId:'OP1'}, {operationId:'OP1',operationStatus:'SUCCESS'});
      const svc = new FbaInboundV2024({ request } as any);
      await approved('list', () => svc.list('ATVPDKIKX0DER'));
      assertContract(request, 'fbaInbound.listInboundPlans.2024-03-20', '/inbound/fba/2024-03-20/inboundPlans');
    });
    it('get -> GET /inbound/fba/2024-03-20/inboundPlans/{planId}', async () => {
      const request = mockRequest({operationId:'OP1'}, {operationId:'OP1',operationStatus:'SUCCESS'});
      const svc = new FbaInboundV2024({ request } as any);
      await approved('get', () => svc.get('ATVPDKIKX0DER', 'PLAN1'));
      assertContract(request, 'fbaInbound.getInboundPlan.2024-03-20', '/inbound/fba/2024-03-20/inboundPlans/PLAN1');
    });
    it('create -> POST /inbound/fba/2024-03-20/inboundPlans', async () => {
      const request = mockRequest({operationId:'OP1'}, {operationId:'OP1',operationStatus:'SUCCESS'});
      const svc = new FbaInboundV2024({ request } as any);
      await approved('create', () => svc.create('ATVPDKIKX0DER', {} as any));
      assertContract(request, 'fbaInbound.createInboundPlan.2024-03-20', '/inbound/fba/2024-03-20/inboundPlans');
    });
    it('getShipment -> GET /inbound/fba/2024-03-20/inboundPlans/{planId}/shipments/{shipmentId}', async () => {
      const request = mockRequest({operationId:'OP1'}, {operationId:'OP1',operationStatus:'SUCCESS'});
      const svc = new FbaInboundV2024({ request } as any);
      await approved('getShipment', () => svc.getShipment('ATVPDKIKX0DER', 'PLAN1', 'SHIPMENT1'));
      assertContract(request, 'fbaInbound.getShipment.2024-03-20', '/inbound/fba/2024-03-20/inboundPlans/PLAN1/shipments/SHIPMENT1');
    });
    it('cancel -> PUT /inbound/fba/2024-03-20/inboundPlans/{planId}/cancellation', async () => {
      const request = mockRequest({operationId:'OP1'}, {operationId:'OP1',operationStatus:'SUCCESS'});
      const svc = new FbaInboundV2024({ request } as any);
      await approved('cancel', () => svc.cancel('ATVPDKIKX0DER', 'PLAN1'));
      assertContract(request, 'fbaInbound.cancelInboundPlan.2024-03-20', '/inbound/fba/2024-03-20/inboundPlans/PLAN1/cancellation');
    });
    it('updatePlanName -> PUT /inbound/fba/2024-03-20/inboundPlans/{planId}/name', async () => {
      const request = mockRequest({operationId:'OP1'}, {operationId:'OP1',operationStatus:'SUCCESS'});
      const svc = new FbaInboundV2024({ request } as any);
      await approved('updatePlanName', () => svc.updatePlanName('ATVPDKIKX0DER', 'PLAN1', 'NAME1'));
      assertContract(request, 'fbaInbound.updateInboundPlanName.2024-03-20', '/inbound/fba/2024-03-20/inboundPlans/PLAN1/name');
    });
    it('items -> GET /inbound/fba/2024-03-20/inboundPlans/{planId}/items', async () => {
      const request = mockRequest({operationId:'OP1'}, {operationId:'OP1',operationStatus:'SUCCESS'});
      const svc = new FbaInboundV2024({ request } as any);
      await approved('items', () => svc.items('ATVPDKIKX0DER', 'PLAN1'));
      assertContract(request, 'fbaInbound.listInboundPlanItems.2024-03-20', '/inbound/fba/2024-03-20/inboundPlans/PLAN1/items');
    });
    it('setPackingInformation -> POST /inbound/fba/2024-03-20/inboundPlans/{planId}/packingInformation', async () => {
      const request = mockRequest({operationId:'OP1'}, {operationId:'OP1',operationStatus:'SUCCESS'});
      const svc = new FbaInboundV2024({ request } as any);
      await approved('setPackingInformation', () => svc.setPackingInformation('ATVPDKIKX0DER', 'PLAN1', {} as any));
      assertContract(request, 'fbaInbound.setPackingInformation.2024-03-20', '/inbound/fba/2024-03-20/inboundPlans/PLAN1/packingInformation');
    });
    it('listPackingOptions -> GET /inbound/fba/2024-03-20/inboundPlans/{planId}/packingOptions', async () => {
      const request = mockRequest({operationId:'OP1'}, {operationId:'OP1',operationStatus:'SUCCESS'});
      const svc = new FbaInboundV2024({ request } as any);
      await approved('listPackingOptions', () => svc.listPackingOptions('ATVPDKIKX0DER', 'PLAN1'));
      assertContract(request, 'fbaInbound.listPackingOptions.2024-03-20', '/inbound/fba/2024-03-20/inboundPlans/PLAN1/packingOptions');
    });
    it('generatePackingOptions -> POST /inbound/fba/2024-03-20/inboundPlans/{planId}/packingOptions', async () => {
      const request = mockRequest({operationId:'OP1'}, {operationId:'OP1',operationStatus:'SUCCESS'});
      const svc = new FbaInboundV2024({ request } as any);
      await svc.generatePackingOptions('ATVPDKIKX0DER', 'PLAN1');
      assertContract(request, 'fbaInbound.generatePackingOptions.2024-03-20', '/inbound/fba/2024-03-20/inboundPlans/PLAN1/packingOptions');
    });
    it('confirmPackingOption -> POST /inbound/fba/2024-03-20/inboundPlans/{planId}/packingOptions/{optionId}/confirmation', async () => {
      const request = mockRequest({operationId:'OP1'}, {operationId:'OP1',operationStatus:'SUCCESS'});
      const svc = new FbaInboundV2024({ request } as any);
      await approved('confirmPackingOption', () => svc.confirmPackingOption('ATVPDKIKX0DER', 'PLAN1', 'OPTION1'));
      assertContract(request, 'fbaInbound.confirmPackingOption.2024-03-20', '/inbound/fba/2024-03-20/inboundPlans/PLAN1/packingOptions/OPTION1/confirmation');
    });
    it('listPackingGroupBoxes -> GET /inbound/fba/2024-03-20/inboundPlans/{planId}/packingGroups/{groupId}/boxes', async () => {
      const request = mockRequest({operationId:'OP1'}, {operationId:'OP1',operationStatus:'SUCCESS'});
      const svc = new FbaInboundV2024({ request } as any);
      await approved('listPackingGroupBoxes', () => svc.listPackingGroupBoxes('ATVPDKIKX0DER', 'PLAN1', 'GROUP1'));
      assertContract(request, 'fbaInbound.listPackingGroupBoxes.2024-03-20', '/inbound/fba/2024-03-20/inboundPlans/PLAN1/packingGroups/GROUP1/boxes');
    });
    it('listPlacementOptions -> GET /inbound/fba/2024-03-20/inboundPlans/{planId}/placementOptions', async () => {
      const request = mockRequest({operationId:'OP1'}, {operationId:'OP1',operationStatus:'SUCCESS'});
      const svc = new FbaInboundV2024({ request } as any);
      await approved('listPlacementOptions', () => svc.listPlacementOptions('ATVPDKIKX0DER', 'PLAN1'));
      assertContract(request, 'fbaInbound.listPlacementOptions.2024-03-20', '/inbound/fba/2024-03-20/inboundPlans/PLAN1/placementOptions');
    });
    it('generatePlacementOptions -> POST /inbound/fba/2024-03-20/inboundPlans/{planId}/placementOptions', async () => {
      const request = mockRequest({operationId:'OP1'}, {operationId:'OP1',operationStatus:'SUCCESS'});
      const svc = new FbaInboundV2024({ request } as any);
      await svc.generatePlacementOptions('ATVPDKIKX0DER', 'PLAN1', {} as any);
      assertContract(request, 'fbaInbound.generatePlacementOptions.2024-03-20', '/inbound/fba/2024-03-20/inboundPlans/PLAN1/placementOptions');
    });
    it('confirmPlacementOption -> POST /inbound/fba/2024-03-20/inboundPlans/{planId}/placementOptions/{optionId}/confirmation', async () => {
      const request = mockRequest({operationId:'OP1'}, {operationId:'OP1',operationStatus:'SUCCESS'});
      const svc = new FbaInboundV2024({ request } as any);
      await approved('confirmPlacementOption', () => svc.confirmPlacementOption('ATVPDKIKX0DER', 'PLAN1', 'OPTION1'));
      assertContract(request, 'fbaInbound.confirmPlacementOption.2024-03-20', '/inbound/fba/2024-03-20/inboundPlans/PLAN1/placementOptions/OPTION1/confirmation');
    });
    it('listTransportationOptions -> GET /inbound/fba/2024-03-20/inboundPlans/{planId}/transportationOptions', async () => {
      const request = mockRequest({operationId:'OP1'}, {operationId:'OP1',operationStatus:'SUCCESS'});
      const svc = new FbaInboundV2024({ request } as any);
      await approved('listTransportationOptions', () => svc.listTransportationOptions('ATVPDKIKX0DER', 'PLAN1'));
      assertContract(request, 'fbaInbound.listTransportationOptions.2024-03-20', '/inbound/fba/2024-03-20/inboundPlans/PLAN1/transportationOptions');
    });
    it('generateTransportationOptions -> POST /inbound/fba/2024-03-20/inboundPlans/{planId}/transportationOptions', async () => {
      const request = mockRequest({operationId:'OP1'}, {operationId:'OP1',operationStatus:'SUCCESS'});
      const svc = new FbaInboundV2024({ request } as any);
      await svc.generateTransportationOptions('ATVPDKIKX0DER', 'PLAN1', {} as any);
      assertContract(request, 'fbaInbound.generateTransportationOptions.2024-03-20', '/inbound/fba/2024-03-20/inboundPlans/PLAN1/transportationOptions');
    });
    it('confirmTransportationOptions -> POST /inbound/fba/2024-03-20/inboundPlans/{planId}/transportationOptions/confirmation', async () => {
      const request = mockRequest({operationId:'OP1'}, {operationId:'OP1',operationStatus:'SUCCESS'});
      const svc = new FbaInboundV2024({ request } as any);
      await approved('confirmTransportationOptions', () => svc.confirmTransportationOptions('ATVPDKIKX0DER', 'PLAN1', {} as any));
      assertContract(request, 'fbaInbound.confirmTransportationOptions.2024-03-20', '/inbound/fba/2024-03-20/inboundPlans/PLAN1/transportationOptions/confirmation');
    });
    it('listPrepDetails -> GET /inbound/fba/2024-03-20/items/prepDetails', async () => {
      const request = mockRequest({operationId:'OP1'}, {operationId:'OP1',operationStatus:'SUCCESS'});
      const svc = new FbaInboundV2024({ request } as any);
      await approved('listPrepDetails', () => svc.listPrepDetails('ATVPDKIKX0DER', ['MSKU1']));
      assertContract(request, 'fbaInbound.listPrepDetails.2024-03-20', '/inbound/fba/2024-03-20/items/prepDetails');
    });
    it('listItemComplianceDetails -> GET /inbound/fba/2024-03-20/items/compliance', async () => {
      const request = mockRequest({operationId:'OP1'}, {operationId:'OP1',operationStatus:'SUCCESS'});
      const svc = new FbaInboundV2024({ request } as any);
      await approved('listItemComplianceDetails', () => svc.listItemComplianceDetails('ATVPDKIKX0DER', ['MSKU1']));
      assertContract(request, 'fbaInbound.listItemComplianceDetails.2024-03-20', '/inbound/fba/2024-03-20/items/compliance');
    });
    it('listShipmentItems -> GET /inbound/fba/2024-03-20/inboundPlans/{planId}/shipments/{shipmentId}/items', async () => {
      const request = mockRequest({operationId:'OP1'}, {operationId:'OP1',operationStatus:'SUCCESS'});
      const svc = new FbaInboundV2024({ request } as any);
      await approved('listShipmentItems', () => svc.listShipmentItems('ATVPDKIKX0DER', 'PLAN1', 'SHIPMENT1'));
      assertContract(request, 'fbaInbound.listShipmentItems.2024-03-20', '/inbound/fba/2024-03-20/inboundPlans/PLAN1/shipments/SHIPMENT1/items');
    });
    it('listShipmentBoxes -> GET /inbound/fba/2024-03-20/inboundPlans/{planId}/shipments/{shipmentId}/boxes', async () => {
      const request = mockRequest({operationId:'OP1'}, {operationId:'OP1',operationStatus:'SUCCESS'});
      const svc = new FbaInboundV2024({ request } as any);
      await approved('listShipmentBoxes', () => svc.listShipmentBoxes('ATVPDKIKX0DER', 'PLAN1', 'SHIPMENT1'));
      assertContract(request, 'fbaInbound.listShipmentBoxes.2024-03-20', '/inbound/fba/2024-03-20/inboundPlans/PLAN1/shipments/SHIPMENT1/boxes');
    });
    it('listShipmentPallets -> GET /inbound/fba/2024-03-20/inboundPlans/{planId}/shipments/{shipmentId}/pallets', async () => {
      const request = mockRequest({operationId:'OP1'}, {operationId:'OP1',operationStatus:'SUCCESS'});
      const svc = new FbaInboundV2024({ request } as any);
      await approved('listShipmentPallets', () => svc.listShipmentPallets('ATVPDKIKX0DER', 'PLAN1', 'SHIPMENT1'));
      assertContract(request, 'fbaInbound.listShipmentPallets.2024-03-20', '/inbound/fba/2024-03-20/inboundPlans/PLAN1/shipments/SHIPMENT1/pallets');
    });
    it('updateShipmentName -> PUT /inbound/fba/2024-03-20/inboundPlans/{planId}/shipments/{shipmentId}/name', async () => {
      const request = mockRequest({operationId:'OP1'}, {operationId:'OP1',operationStatus:'SUCCESS'});
      const svc = new FbaInboundV2024({ request } as any);
      await approved('updateShipmentName', () => svc.updateShipmentName('ATVPDKIKX0DER', 'PLAN1', 'SHIPMENT1', 'NAME1'));
      assertContract(request, 'fbaInbound.updateShipmentName.2024-03-20', '/inbound/fba/2024-03-20/inboundPlans/PLAN1/shipments/SHIPMENT1/name');
    });
    it('updateShipmentSourceAddress -> PUT /inbound/fba/2024-03-20/inboundPlans/{planId}/shipments/{shipmentId}/sourceAddress', async () => {
      const request = mockRequest({operationId:'OP1'}, {operationId:'OP1',operationStatus:'SUCCESS'});
      const svc = new FbaInboundV2024({ request } as any);
      await approved('updateShipmentSourceAddress', () => svc.updateShipmentSourceAddress('ATVPDKIKX0DER', 'PLAN1', 'SHIPMENT1', {} as any));
      assertContract(request, 'fbaInbound.updateShipmentSourceAddress.2024-03-20', '/inbound/fba/2024-03-20/inboundPlans/PLAN1/shipments/SHIPMENT1/sourceAddress');
    });
    it('updateShipmentTrackingDetails -> PUT /inbound/fba/2024-03-20/inboundPlans/{planId}/shipments/{shipmentId}/trackingDetails', async () => {
      const request = mockRequest({operationId:'OP1'}, {operationId:'OP1',operationStatus:'SUCCESS'});
      const svc = new FbaInboundV2024({ request } as any);
      await approved('updateShipmentTrackingDetails', () => svc.updateShipmentTrackingDetails('ATVPDKIKX0DER', 'PLAN1', 'SHIPMENT1', {} as any));
      assertContract(request, 'fbaInbound.updateShipmentTrackingDetails.2024-03-20', '/inbound/fba/2024-03-20/inboundPlans/PLAN1/shipments/SHIPMENT1/trackingDetails');
    });
    it('operation -> GET /inbound/fba/2024-03-20/operations/{operationId}', async () => {
      const request = mockRequest({operationId:'OP1'}, {operationId:'OP1',operationStatus:'SUCCESS'});
      const svc = new FbaInboundV2024({ request } as any);
      await approved('operation', () => svc.operation('ATVPDKIKX0DER', 'OPERATION1'));
      assertContract(request, 'fbaInbound.getInboundOperationStatus.2024-03-20', '/inbound/fba/2024-03-20/operations/OPERATION1');
    });
    it('listDeliveryWindowOptions -> GET /inbound/fba/2024-03-20/inboundPlans/{planId}/shipments/{shipmentId}/deliveryWindowOptions', async () => {
      const request = mockRequest({operationId:'OP1'}, {operationId:'OP1',operationStatus:'SUCCESS'});
      const svc = new FbaInboundV2024({ request } as any);
      await approved('listDeliveryWindowOptions', () => svc.listDeliveryWindowOptions('ATVPDKIKX0DER', 'PLAN1', 'SHIPMENT1'));
      assertContract(request, 'fbaInbound.listDeliveryWindowOptions.2024-03-20', '/inbound/fba/2024-03-20/inboundPlans/PLAN1/shipments/SHIPMENT1/deliveryWindowOptions');
    });
    it('generateDeliveryWindowOptions -> POST /inbound/fba/2024-03-20/inboundPlans/{planId}/shipments/{shipmentId}/deliveryWindowOptions', async () => {
      const request = mockRequest({operationId:'OP1'}, {operationId:'OP1',operationStatus:'SUCCESS'});
      const svc = new FbaInboundV2024({ request } as any);
      await svc.generateDeliveryWindowOptions('ATVPDKIKX0DER', 'PLAN1', 'SHIPMENT1');
      assertContract(request, 'fbaInbound.generateDeliveryWindowOptions.2024-03-20', '/inbound/fba/2024-03-20/inboundPlans/PLAN1/shipments/SHIPMENT1/deliveryWindowOptions');
    });
    it('confirmDeliveryWindowOptions -> POST /inbound/fba/2024-03-20/inboundPlans/{planId}/shipments/{shipmentId}/deliveryWindowOptions/{optionId}/confirmation', async () => {
      const request = mockRequest({operationId:'OP1'}, {operationId:'OP1',operationStatus:'SUCCESS'});
      const svc = new FbaInboundV2024({ request } as any);
      await approved('confirmDeliveryWindowOptions', () => svc.confirmDeliveryWindowOptions('ATVPDKIKX0DER', 'PLAN1', 'SHIPMENT1', 'OPTION1'));
      assertContract(request, 'fbaInbound.confirmDeliveryWindowOptions.2024-03-20', '/inbound/fba/2024-03-20/inboundPlans/PLAN1/shipments/SHIPMENT1/deliveryWindowOptions/OPTION1/confirmation');
    });
    it('listPlanBoxes -> GET /inbound/fba/2024-03-20/inboundPlans/{planId}/boxes', async () => {
      const request = mockRequest({operationId:'OP1'}, {operationId:'OP1',operationStatus:'SUCCESS'});
      const svc = new FbaInboundV2024({ request } as any);
      await approved('listPlanBoxes', () => svc.listPlanBoxes('ATVPDKIKX0DER', 'PLAN1'));
      assertContract(request, 'fbaInbound.listInboundPlanBoxes.2024-03-20', '/inbound/fba/2024-03-20/inboundPlans/PLAN1/boxes');
    });
    it('listPlanPallets -> GET /inbound/fba/2024-03-20/inboundPlans/{planId}/pallets', async () => {
      const request = mockRequest({operationId:'OP1'}, {operationId:'OP1',operationStatus:'SUCCESS'});
      const svc = new FbaInboundV2024({ request } as any);
      await approved('listPlanPallets', () => svc.listPlanPallets('ATVPDKIKX0DER', 'PLAN1'));
      assertContract(request, 'fbaInbound.listInboundPlanPallets.2024-03-20', '/inbound/fba/2024-03-20/inboundPlans/PLAN1/pallets');
    });
    it('listPackingGroupItems -> GET /inbound/fba/2024-03-20/inboundPlans/{planId}/packingGroups/{groupId}/items', async () => {
      const request = mockRequest({operationId:'OP1'}, {operationId:'OP1',operationStatus:'SUCCESS'});
      const svc = new FbaInboundV2024({ request } as any);
      await approved('listPackingGroupItems', () => svc.listPackingGroupItems('ATVPDKIKX0DER', 'PLAN1', 'GROUP1'));
      assertContract(request, 'fbaInbound.listPackingGroupItems.2024-03-20', '/inbound/fba/2024-03-20/inboundPlans/PLAN1/packingGroups/GROUP1/items');
    });
    it('generateShipmentContentUpdatePreviews -> POST /inbound/fba/2024-03-20/inboundPlans/{planId}/shipments/{shipmentId}/contentUpdatePreviews', async () => {
      const request = mockRequest({operationId:'OP1'}, {operationId:'OP1',operationStatus:'SUCCESS'});
      const svc = new FbaInboundV2024({ request } as any);
      await approved('generateShipmentContentUpdatePreviews', () => svc.generateShipmentContentUpdatePreviews('ATVPDKIKX0DER', 'PLAN1', 'SHIPMENT1', {} as any));
      assertContract(request, 'fbaInbound.generateShipmentContentUpdatePreviews.2024-03-20', '/inbound/fba/2024-03-20/inboundPlans/PLAN1/shipments/SHIPMENT1/contentUpdatePreviews');
    });
    it('listShipmentContentUpdatePreviews -> GET /inbound/fba/2024-03-20/inboundPlans/{planId}/shipments/{shipmentId}/contentUpdatePreviews', async () => {
      const request = mockRequest({operationId:'OP1'}, {operationId:'OP1',operationStatus:'SUCCESS'});
      const svc = new FbaInboundV2024({ request } as any);
      await approved('listShipmentContentUpdatePreviews', () => svc.listShipmentContentUpdatePreviews('ATVPDKIKX0DER', 'PLAN1', 'SHIPMENT1'));
      assertContract(request, 'fbaInbound.listShipmentContentUpdatePreviews.2024-03-20', '/inbound/fba/2024-03-20/inboundPlans/PLAN1/shipments/SHIPMENT1/contentUpdatePreviews');
    });
    it('getShipmentContentUpdatePreview -> GET /inbound/fba/2024-03-20/inboundPlans/{planId}/shipments/{shipmentId}/contentUpdatePreviews/{previewId}', async () => {
      const request = mockRequest({operationId:'OP1'}, {operationId:'OP1',operationStatus:'SUCCESS'});
      const svc = new FbaInboundV2024({ request } as any);
      await approved('getShipmentContentUpdatePreview', () => svc.getShipmentContentUpdatePreview('ATVPDKIKX0DER', 'PLAN1', 'SHIPMENT1', 'PREVIEW1'));
      assertContract(request, 'fbaInbound.getShipmentContentUpdatePreview.2024-03-20', '/inbound/fba/2024-03-20/inboundPlans/PLAN1/shipments/SHIPMENT1/contentUpdatePreviews/PREVIEW1');
    });
    it('confirmShipmentContentUpdatePreview -> POST /inbound/fba/2024-03-20/inboundPlans/{planId}/shipments/{shipmentId}/contentUpdatePreviews/{previewId}/confirmation', async () => {
      const request = mockRequest({operationId:'OP1'}, {operationId:'OP1',operationStatus:'SUCCESS'});
      const svc = new FbaInboundV2024({ request } as any);
      await approved('confirmShipmentContentUpdatePreview', () => svc.confirmShipmentContentUpdatePreview('ATVPDKIKX0DER', 'PLAN1', 'SHIPMENT1', 'PREVIEW1'));
      assertContract(request, 'fbaInbound.confirmShipmentContentUpdatePreview.2024-03-20', '/inbound/fba/2024-03-20/inboundPlans/PLAN1/shipments/SHIPMENT1/contentUpdatePreviews/PREVIEW1/confirmation');
    });
    it('generateSelfShipAppointmentSlots -> POST /inbound/fba/2024-03-20/inboundPlans/{planId}/shipments/{shipmentId}/selfShipAppointmentSlots', async () => {
      const request = mockRequest({operationId:'OP1'}, {operationId:'OP1',operationStatus:'SUCCESS'});
      const svc = new FbaInboundV2024({ request } as any);
      await svc.generateSelfShipAppointmentSlots('ATVPDKIKX0DER', 'PLAN1', 'SHIPMENT1');
      assertContract(request, 'fbaInbound.generateSelfShipAppointmentSlots.2024-03-20', '/inbound/fba/2024-03-20/inboundPlans/PLAN1/shipments/SHIPMENT1/selfShipAppointmentSlots');
    });
    it('listSelfShipAppointmentSlots -> GET /inbound/fba/2024-03-20/inboundPlans/{planId}/shipments/{shipmentId}/selfShipAppointmentSlots', async () => {
      const request = mockRequest({operationId:'OP1'}, {operationId:'OP1',operationStatus:'SUCCESS'});
      const svc = new FbaInboundV2024({ request } as any);
      await approved('listSelfShipAppointmentSlots', () => svc.listSelfShipAppointmentSlots('ATVPDKIKX0DER', 'PLAN1', 'SHIPMENT1'));
      assertContract(request, 'fbaInbound.getSelfShipAppointmentSlots.2024-03-20', '/inbound/fba/2024-03-20/inboundPlans/PLAN1/shipments/SHIPMENT1/selfShipAppointmentSlots');
    });
    it('scheduleSelfShipAppointment -> POST /inbound/fba/2024-03-20/inboundPlans/{planId}/shipments/{shipmentId}/selfShipAppointmentSlots/{slotId}/schedule', async () => {
      const request = mockRequest({operationId:'OP1'}, {operationId:'OP1',operationStatus:'SUCCESS'});
      const svc = new FbaInboundV2024({ request } as any);
      await approved('scheduleSelfShipAppointment', () => svc.scheduleSelfShipAppointment('ATVPDKIKX0DER', 'PLAN1', 'SHIPMENT1', 'SLOT1', {} as any));
      assertContract(request, 'fbaInbound.scheduleSelfShipAppointment.2024-03-20', '/inbound/fba/2024-03-20/inboundPlans/PLAN1/shipments/SHIPMENT1/selfShipAppointmentSlots/SLOT1/schedule');
    });
    it('cancelSelfShipAppointment -> PUT /inbound/fba/2024-03-20/inboundPlans/{planId}/shipments/{shipmentId}/selfShipAppointmentCancellation', async () => {
      const request = mockRequest({operationId:'OP1'}, {operationId:'OP1',operationStatus:'SUCCESS'});
      const svc = new FbaInboundV2024({ request } as any);
      await approved('cancelSelfShipAppointment', () => svc.cancelSelfShipAppointment('ATVPDKIKX0DER', 'PLAN1', 'SHIPMENT1', {} as any));
      assertContract(request, 'fbaInbound.cancelSelfShipAppointment.2024-03-20', '/inbound/fba/2024-03-20/inboundPlans/PLAN1/shipments/SHIPMENT1/selfShipAppointmentCancellation');
    });
    it('getDeliveryChallanDocument -> GET /inbound/fba/2024-03-20/inboundPlans/{planId}/shipments/{shipmentId}/deliveryChallanDocument', async () => {
      const request = mockRequest({operationId:'OP1'}, {operationId:'OP1',operationStatus:'SUCCESS'});
      const svc = new FbaInboundV2024({ request } as any);
      await approved('getDeliveryChallanDocument', () => svc.getDeliveryChallanDocument('ATVPDKIKX0DER', 'PLAN1', 'SHIPMENT1'));
      assertContract(request, 'fbaInbound.getDeliveryChallanDocument.2024-03-20', '/inbound/fba/2024-03-20/inboundPlans/PLAN1/shipments/SHIPMENT1/deliveryChallanDocument');
    });
  });
}
