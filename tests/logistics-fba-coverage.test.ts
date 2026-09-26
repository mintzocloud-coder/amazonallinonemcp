import { describe, expect, it, vi } from 'vitest';
import { FbaInboundV2024 } from '../src/domains/fba-inbound-v2024.js';
import { withApprovalGrant } from '../src/security/approval.js';

function approved<T>(fn:()=>T):T {
  return withApprovalGrant({
    approvalId:'fba-coverage-test',
    toolName:'fba_test',
    sellerId:'SELLER1',
    scopeId:'ATVPDKIKX0DER',
    marketplaceId:'ATVPDKIKX0DER',
    expiresAt:Math.floor(Date.now()/1000)+60
  },fn);
}

function opSuccess(request:ReturnType<typeof vi.fn>,operationId:string){
  request
    .mockResolvedValueOnce({operationId})
    .mockResolvedValueOnce({
      operationId,
      operationStatus:'SUCCESS'
    });
}

describe('FBA Inbound logistics coverage',()=>{
  it('lists plan boxes at the plan boxes endpoint with pagination',async()=>{
    const request=vi.fn().mockResolvedValue({boxes:[]});
    const service=new FbaInboundV2024({request} as any);
    await service.listPlanBoxes('ATVPDKIKX0DER','PLAN1',50,'TOKEN1');

    const [descriptor,,init]=request.mock.calls[0];
    expect(descriptor.path).toBe('/inbound/fba/2024-03-20/inboundPlans/PLAN1/boxes');
    expect(init.query).toMatchObject({pageSize:50,paginationToken:'TOKEN1'});
  });

  it('lists plan pallets at the plan pallets endpoint',async()=>{
    const request=vi.fn().mockResolvedValue({pallets:[]});
    const service=new FbaInboundV2024({request} as any);
    await service.listPlanPallets('ATVPDKIKX0DER','PLAN1');

    const [descriptor]=request.mock.calls[0];
    expect(descriptor.path).toBe('/inbound/fba/2024-03-20/inboundPlans/PLAN1/pallets');
  });

  it('lists packing group items at the packing group items endpoint',async()=>{
    const request=vi.fn().mockResolvedValue({items:[]});
    const service=new FbaInboundV2024({request} as any);
    await service.listPackingGroupItems('ATVPDKIKX0DER','PLAN1','GROUP1');

    const [descriptor]=request.mock.calls[0];
    expect(descriptor.path).toBe(
      '/inbound/fba/2024-03-20/inboundPlans/PLAN1/packingGroups/GROUP1/items'
    );
  });

  it('rejects content-preview generation without owner approval',async()=>{
    const request=vi.fn();
    const service=new FbaInboundV2024({request} as any);
    await expect(service.generateShipmentContentUpdatePreviews(
      'ATVPDKIKX0DER','PLAN1','SHIP1',{boxes:[],items:[]},false
    )).rejects.toThrow();
    expect(request).not.toHaveBeenCalled();
  });

  it('generates content-update previews through async operation verification',async()=>{
    const request=vi.fn();
    opSuccess(request,'OP-PREVIEW');
    const service=new FbaInboundV2024({request} as any);
    const body={boxes:[{packageId:'B1'}],items:[{msku:'M1'}]};
    const result=await approved(()=>service.generateShipmentContentUpdatePreviews(
      'ATVPDKIKX0DER','PLAN1','SHIP1',body,true
    ));

    expect(result.verified).toBe(true);
    const [descriptor,,init]=request.mock.calls[0];
    expect(descriptor.path).toBe(
      '/inbound/fba/2024-03-20/inboundPlans/PLAN1/shipments/SHIP1/contentUpdatePreviews'
    );
    expect(descriptor.method).toBe('POST');
    expect(init.body).toBe(body);
  });

  it('lists content-update previews with bounded pageSize',async()=>{
    const request=vi.fn().mockResolvedValue({previews:[]});
    const service=new FbaInboundV2024({request} as any);
    await service.listShipmentContentUpdatePreviews('ATVPDKIKX0DER','PLAN1','SHIP1',20);

    const [descriptor,,init]=request.mock.calls[0];
    expect(descriptor.path).toBe(
      '/inbound/fba/2024-03-20/inboundPlans/PLAN1/shipments/SHIP1/contentUpdatePreviews'
    );
    expect(init.query).toMatchObject({pageSize:20});
  });

  it('gets one content-update preview by ID',async()=>{
    const request=vi.fn().mockResolvedValue({previewId:'PREV1'});
    const service=new FbaInboundV2024({request} as any);
    await service.getShipmentContentUpdatePreview('ATVPDKIKX0DER','PLAN1','SHIP1','PREV1');

    const [descriptor]=request.mock.calls[0];
    expect(descriptor.path).toBe(
      '/inbound/fba/2024-03-20/inboundPlans/PLAN1/shipments/SHIP1/contentUpdatePreviews/PREV1'
    );
  });

  it('confirms a content-update preview through async operation verification',async()=>{
    const request=vi.fn();
    opSuccess(request,'OP-CONFIRM');
    const service=new FbaInboundV2024({request} as any);
    const result=await approved(()=>service.confirmShipmentContentUpdatePreview(
      'ATVPDKIKX0DER','PLAN1','SHIP1','PREV1',true
    ));

    expect(result.verified).toBe(true);
    const [descriptor]=request.mock.calls[0];
    expect(descriptor.path).toBe(
      '/inbound/fba/2024-03-20/inboundPlans/PLAN1/shipments/SHIP1/contentUpdatePreviews/PREV1/confirmation'
    );
  });

  it('generates self-ship appointment slots with optional date bounds',async()=>{
    const request=vi.fn();
    opSuccess(request,'OP-SLOTS');
    const service=new FbaInboundV2024({request} as any);
    const body={desiredStartDate:'2026-10-01T00:00:00Z',desiredEndDate:'2026-10-05T00:00:00Z'};
    const result=await service.generateSelfShipAppointmentSlots(
      'ATVPDKIKX0DER','PLAN1','SHIP1',body
    );

    expect(result.verified).toBe(true);
    const [descriptor,,init]=request.mock.calls[0];
    expect(descriptor.path).toBe(
      '/inbound/fba/2024-03-20/inboundPlans/PLAN1/shipments/SHIP1/selfShipAppointmentSlots'
    );
    expect(init.body).toBe(body);
  });

  it('lists self-ship appointment slots',async()=>{
    const request=vi.fn().mockResolvedValue({slots:[]});
    const service=new FbaInboundV2024({request} as any);
    await service.listSelfShipAppointmentSlots('ATVPDKIKX0DER','PLAN1','SHIP1');

    const [descriptor]=request.mock.calls[0];
    expect(descriptor.method).toBe('GET');
    expect(descriptor.path).toBe(
      '/inbound/fba/2024-03-20/inboundPlans/PLAN1/shipments/SHIP1/selfShipAppointmentSlots'
    );
  });

  it('rejects self-ship scheduling without owner approval',async()=>{
    const request=vi.fn();
    const service=new FbaInboundV2024({request} as any);
    await expect(service.scheduleSelfShipAppointment(
      'ATVPDKIKX0DER','PLAN1','SHIP1','SLOT1',{},false
    )).rejects.toThrow();
    expect(request).not.toHaveBeenCalled();
  });

  it('schedules a self-ship appointment synchronously and verifies details',async()=>{
    const request=vi.fn().mockResolvedValue({
      selfShipAppointmentDetails:{appointmentId:'APT1'}
    });
    const service=new FbaInboundV2024({request} as any);
    const result=await approved(()=>service.scheduleSelfShipAppointment(
      'ATVPDKIKX0DER','PLAN1','SHIP1','SLOT1',
      {reasonComment:'VEHICLE_DELAY'},true
    ));

    expect(result.verified).toBe(true);
    const [descriptor,,init]=request.mock.calls[0];
    expect(descriptor.path).toBe(
      '/inbound/fba/2024-03-20/inboundPlans/PLAN1/shipments/SHIP1/selfShipAppointmentSlots/SLOT1/schedule'
    );
    expect(init.body).toMatchObject({reasonComment:'VEHICLE_DELAY'});
  });

  it('flags scheduling verification when appointment details are missing',async()=>{
    const request=vi.fn().mockResolvedValue({});
    const service=new FbaInboundV2024({request} as any);
    const result=await approved(()=>service.scheduleSelfShipAppointment(
      'ATVPDKIKX0DER','PLAN1','SHIP1','SLOT1',{},true
    ));

    expect(result.verified).toBe(false);
    expect(result.mismatches?.join(' ') ?? '').toContain('selfShipAppointmentDetails');
  });

  it('cancels a self-ship appointment through async operation verification',async()=>{
    const request=vi.fn();
    opSuccess(request,'OP-CANCEL-SLOT');
    const service=new FbaInboundV2024({request} as any);
    const result=await approved(()=>service.cancelSelfShipAppointment(
      'ATVPDKIKX0DER','PLAN1','SHIP1',
      {reasonComment:'SLOT_NOT_SUITABLE'},true
    ));

    expect(result.verified).toBe(true);
    const [descriptor,,init]=request.mock.calls[0];
    expect(descriptor.method).toBe('PUT');
    expect(descriptor.path).toBe(
      '/inbound/fba/2024-03-20/inboundPlans/PLAN1/shipments/SHIP1/selfShipAppointmentCancellation'
    );
    expect(init.body).toMatchObject({reasonComment:'SLOT_NOT_SUITABLE'});
  });

  it('gets the delivery challan document by path IDs only',async()=>{
    const request=vi.fn().mockResolvedValue({document:'CHALLAN'});
    const service=new FbaInboundV2024({request} as any);
    await service.getDeliveryChallanDocument('ATVPDKIKX0DER','PLAN1','SHIP1');

    const [descriptor,,init]=request.mock.calls[0];
    expect(descriptor.path).toBe(
      '/inbound/fba/2024-03-20/inboundPlans/PLAN1/shipments/SHIP1/deliveryChallanDocument'
    );
    expect(init.query).toBeUndefined();
    expect(init.body).toBeUndefined();
  });

  it('derives shipment summaries from the plan without the removed endpoint',async()=>{
    const request=vi.fn().mockResolvedValue({
      inboundPlanId:'PLAN1',
      shipments:[{shipmentId:'SHIP1'},{shipmentId:'SHIP2'}]
    });
    const service=new FbaInboundV2024({request} as any);
    const result=await service.listShipments('ATVPDKIKX0DER','PLAN1');

    expect(request).toHaveBeenCalledTimes(1);
    const [descriptor]=request.mock.calls[0];
    expect(descriptor.path).toBe('/inbound/fba/2024-03-20/inboundPlans/PLAN1');
    expect(result.shipments).toHaveLength(2);
    expect(result.inboundPlanId).toBe('PLAN1');
  });
});

describe('FBA Inbound item endpoint corrections',()=>{
  it('queries prep details by comma-joined mskus at the items endpoint',async()=>{
    const request=vi.fn().mockResolvedValue({details:[]});
    const service=new FbaInboundV2024({request} as any);
    await service.listPrepDetails('ATVPDKIKX0DER',['MSKU1','MSKU2']);

    const [descriptor,,init]=request.mock.calls[0];
    expect(descriptor.path).toBe('/inbound/fba/2024-03-20/items/prepDetails');
    expect(init.query).toMatchObject({
      mskus:'MSKU1,MSKU2',
      marketplaceId:'ATVPDKIKX0DER'
    });
  });

  it('sets prep details without a plan ID and enforces marketplace consistency',async()=>{
    const request=vi.fn();
    opSuccess(request,'OP-PREP');
    const service=new FbaInboundV2024({request} as any);
    const body={marketplaceId:'ATVPDKIKX0DER',mskuPrepDetails:[]};
    const result=await approved(()=>service.setPrepDetails(
      'ATVPDKIKX0DER',body,true
    ));

    expect(result.verified).toBe(true);
    const [descriptor,,init]=request.mock.calls[0];
    expect(descriptor.method).toBe('POST');
    expect(descriptor.path).toBe('/inbound/fba/2024-03-20/items/prepDetails');
    expect(init.body).toBe(body);
    expect(init.ids).toBeUndefined();
  });

  it('rejects prep writes when the body marketplaceId mismatches the scope',async()=>{
    const request=vi.fn();
    const service=new FbaInboundV2024({request} as any);
    expect(()=>approved(()=>service.setPrepDetails(
      'ATVPDKIKX0DER',
      {marketplaceId:'A21TJRUUN4KGV',mskuPrepDetails:[]},
      true
    ))).toThrow('does not match');
    expect(request).not.toHaveBeenCalled();
  });

  it('queries compliance details by comma-joined mskus at the items endpoint',async()=>{
    const request=vi.fn().mockResolvedValue({details:[]});
    const service=new FbaInboundV2024({request} as any);
    await service.listItemComplianceDetails('ATVPDKIKX0DER',['MSKU1']);

    const [descriptor,,init]=request.mock.calls[0];
    expect(descriptor.path).toBe('/inbound/fba/2024-03-20/items/compliance');
    expect(init.query).toMatchObject({
      mskus:'MSKU1',
      marketplaceId:'ATVPDKIKX0DER'
    });
  });

  it('updates compliance with marketplaceId in the query and no plan ID',async()=>{
    const request=vi.fn();
    opSuccess(request,'OP-COMPLIANCE');
    const service=new FbaInboundV2024({request} as any);
    const body={msku:'MSKU1',taxDetails:{}};
    const result=await approved(()=>service.updateItemComplianceDetails(
      'ATVPDKIKX0DER',body,true
    ));

    expect(result.verified).toBe(true);
    const [descriptor,,init]=request.mock.calls[0];
    expect(descriptor.method).toBe('PUT');
    expect(descriptor.path).toBe('/inbound/fba/2024-03-20/items/compliance');
    expect(init.query).toMatchObject({marketplaceId:'ATVPDKIKX0DER'});
    expect(init.body).toBe(body);
  });

  it('requires approval for marketplace item label creation',()=>{
    const request=vi.fn();
    const service=new FbaInboundV2024({request} as any);
    expect(()=>service.createMarketplaceItemLabels(
      'ATVPDKIKX0DER',
      {marketplaceId:'ATVPDKIKX0DER',labelType:'BARCODE',mskuQuantities:[]},
      false
    )).toThrow();
    expect(request).not.toHaveBeenCalled();
  });

  it('creates marketplace item labels at the items labels endpoint when approved',async()=>{
    const request=vi.fn().mockResolvedValue({documentDownloads:[]});
    const service=new FbaInboundV2024({request} as any);
    const body={marketplaceId:'ATVPDKIKX0DER',labelType:'BARCODE',mskuQuantities:[]};
    await approved(()=>service.createMarketplaceItemLabels(
      'ATVPDKIKX0DER',body,true
    ));

    const [descriptor,,init]=request.mock.calls[0];
    expect(descriptor.method).toBe('POST');
    expect(descriptor.path).toBe('/inbound/fba/2024-03-20/items/labels');
    expect(init.body).toBe(body);
  });
});
