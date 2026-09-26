import { describe, expect, it, vi } from 'vitest';
import { FulfillmentOutboundService } from '../src/domains/fulfillment-outbound.js';
import { withApprovalGrant } from '../src/security/approval.js';

function approved<T>(fn:()=>T):T {
  return withApprovalGrant({
    approvalId:'mcf-test',
    toolName:'mcf_test',
    sellerId:'SELLER1',
    scopeId:'ATVPDKIKX0DER',
    marketplaceId:'ATVPDKIKX0DER',
    expiresAt:Math.floor(Date.now()/1000)+60
  },fn);
}

describe('MCF Fulfillment Outbound safety',()=>{
  it('rejects embedded marketplace mismatches before preview',async()=>{
    const request=vi.fn();
    const service=new FulfillmentOutboundService({request} as any);

    expect(()=>service.preview(
      'ATVPDKIKX0DER',
      {
        marketplaceId:'A1F83G8C2ARO7P',
        address:{},
        items:[]
      }
    )).toThrow(/marketplaceId does not match/);

    expect(request).not.toHaveBeenCalled();
  });

  it('accounts for every requested fulfillment return item',async()=>{
    const request=vi.fn().mockResolvedValue({
      payload:{
        returnItems:[
          {sellerReturnItemId:'RET1'}
        ],
        invalidReturnItems:[
          {sellerReturnItemId:'RET2'}
        ]
      }
    });

    const service=new FulfillmentOutboundService({request} as any);

    const result=await approved(()=>service.createReturn(
      'ATVPDKIKX0DER',
      'ORDER1',
      {
        items:[
          {
            sellerReturnItemId:'RET1',
            sellerFulfillmentOrderItemId:'ITEM1',
            amazonShipmentId:'SHIP1',
            returnReasonCode:'OTHER'
          },
          {
            sellerReturnItemId:'RET2',
            sellerFulfillmentOrderItemId:'ITEM2',
            amazonShipmentId:'SHIP2',
            returnReasonCode:'OTHER'
          }
        ]
      },
      true
    ));

    expect(result.verified).toBe(true);
    expect(result.verificationStatus).toBe('verified');
  });
});

describe('MCF Fulfillment Outbound v2026-07-04 migration',()=>{
  const orderBody=()=>({
    orderId:'ABC123',
    channel:'SHOPIFY',
    fulfillmentConfiguration:{
      serviceLevel:{serviceTiers:['STANDARD']},
      action:'SHIP',
      policy:'FILL_ALL_AVAILABLE',
      services:{packaging:{packagingOption:'UNBRANDED'}}
    },
    destination:{
      deliveryAddress:{
        name:'Recipient Name',
        addressLine1:'1000 Winthrop Ave N',
        city:'Seattle',
        countryCode:'US',
        postalCode:'98103',
        stateOrRegion:'WA'
      }
    },
    origin:{countryCode:'US'},
    lineItems:[{
      lineItemId:'item1',
      product:{productIdentifier:{amazonSku:'SKU1'}},
      amount:{unit:'EACHES',value:'2'}
    }]
  });

  it('previews against the v2026-07-04 previews path',async()=>{
    const request=vi.fn().mockResolvedValue({plannedShipments:[]});
    const service=new FulfillmentOutboundService({request} as any);

    await service.preview('ATVPDKIKX0DER',{
      fulfillmentConfiguration:{serviceLevel:{serviceTiers:['EXPEDITED']}},
      destination:{deliveryAddress:{
        name:'Shopper Name',addressLine1:'1000 Winthrop Ave N',
        city:'Seattle',countryCode:'US',postalCode:'98103',stateOrRegion:'WA'
      }},
      origin:{countryCode:'US'},
      excludeEstimatedFees:true,
      lineItems:[{
        product:{productIdentifier:{amazonSku:'SKU1'}},
        amount:{unit:'EACHES',value:'1'}
      }]
    });

    const [descriptor,marketplaceId,init]=request.mock.calls[0];
    expect(descriptor.id).toBe('fulfillmentOutbound.getOrderPreview.2026-07-04');
    expect(descriptor.method).toBe('POST');
    expect(descriptor.path).toBe('/fulfillment/outbound/2026-07-04/previews');
    expect(marketplaceId).toBe('ATVPDKIKX0DER');
    expect(init.body.excludeEstimatedFees).toBe(true);
    expect(request).toHaveBeenCalledTimes(1);
  });

  it('lists via listOrders with updatedAfter/pageToken/shipments',async()=>{
    const request=vi.fn().mockResolvedValue({orders:[],pagination:{}});
    const service=new FulfillmentOutboundService({request} as any);

    await service.list('ATVPDKIKX0DER','2026-09-01T00:00:00Z','PAGE1','INCLUDE');

    const [descriptor,,init]=request.mock.calls[0];
    expect(descriptor.id).toBe('fulfillmentOutbound.listOrders.2026-07-04');
    expect(descriptor.path).toBe('/fulfillment/outbound/2026-07-04/orders');
    expect(init.query).toMatchObject({
      updatedAfter:'2026-09-01T00:00:00Z',
      pageToken:'PAGE1',
      shipments:'INCLUDE'
    });
  });

  it('gets a single order with shipments INCLUDE',async()=>{
    const request=vi.fn().mockResolvedValue({order:{orderId:'ABC123'}});
    const service=new FulfillmentOutboundService({request} as any);

    await service.get('ATVPDKIKX0DER','ABC123','INCLUDE');

    const [descriptor,,init]=request.mock.calls[0];
    expect(descriptor.id).toBe('fulfillmentOutbound.getOrder.2026-07-04');
    expect(descriptor.path).toBe('/fulfillment/outbound/2026-07-04/orders/ABC123');
    expect(init.query).toMatchObject({shipments:'INCLUDE'});
  });

  it('creates via createOrder and verifies against the read-back order',async()=>{
    const body=orderBody();
    const request=vi.fn()
      .mockResolvedValueOnce({accepted:true})
      .mockResolvedValueOnce({order:{...body,status:'PROCESSING'}});
    const service=new FulfillmentOutboundService({request} as any);

    const result=await approved(()=>service.create('ATVPDKIKX0DER',body,true));

    const [descriptor,,init]=request.mock.calls[0];
    expect(descriptor.id).toBe('fulfillmentOutbound.createOrder.2026-07-04');
    expect(descriptor.method).toBe('POST');
    expect(descriptor.path).toBe('/fulfillment/outbound/2026-07-04/orders');
    expect(descriptor.risk).toBe('high-risk-write');
    expect(init.body.orderId).toBe('ABC123');

    const [,readBackMarketplace]=request.mock.calls[1];
    expect(request.mock.calls[1][0].path)
      .toBe('/fulfillment/outbound/2026-07-04/orders/ABC123');
    expect(readBackMarketplace).toBe('ATVPDKIKX0DER');

    expect(result.verified).toBe(true);
    expect(result.verificationStatus).toBe('verified');
  });

  it('rejects create without orderId before any request',async()=>{
    const request=vi.fn();
    const service=new FulfillmentOutboundService({request} as any);

    await expect(approved(()=>service.create('ATVPDKIKX0DER',{channel:'SHOPIFY'},true)))
      .rejects.toThrow(/requires orderId/);
    expect(request).not.toHaveBeenCalled();
  });

  it('updates only the fulfillment action via updateOrder',async()=>{
    const request=vi.fn()
      .mockResolvedValueOnce({})
      .mockResolvedValueOnce({order:{
        orderId:'ABC123',
        fulfillmentConfiguration:{action:'SHIP'}
      }});
    const service=new FulfillmentOutboundService({request} as any);

    const result=await approved(()=>service.update('ATVPDKIKX0DER','ABC123','SHIP',true));

    const [descriptor,,init]=request.mock.calls[0];
    expect(descriptor.id).toBe('fulfillmentOutbound.updateOrder.2026-07-04');
    expect(descriptor.method).toBe('PUT');
    expect(descriptor.path).toBe('/fulfillment/outbound/2026-07-04/orders/ABC123');
    expect(init.body).toEqual({fulfillmentConfiguration:{action:'SHIP'}});

    expect(result.verified).toBe(true);
    expect(result.verificationStatus).toBe('verified');
  });

  it('marks update pending when the read-back action does not match',async()=>{
    const request=vi.fn()
      .mockResolvedValueOnce({})
      .mockResolvedValueOnce({order:{
        orderId:'ABC123',
        fulfillmentConfiguration:{action:'HOLD'}
      }});
    const service=new FulfillmentOutboundService({request} as any);

    const result=await approved(()=>service.update('ATVPDKIKX0DER','ABC123','SHIP',true));

    expect(result.verified).toBe(false);
    expect(result.verificationStatus).toBe('pending');
    expect(result.mismatches?.join(' ')).toContain('fulfillmentConfiguration.action');
  });

  it('cancels via cancelOrder and verifies the CANCELLED status',async()=>{
    const request=vi.fn()
      .mockResolvedValueOnce({})
      .mockResolvedValueOnce({order:{orderId:'ABC123',status:'CANCELLED'}});
    const service=new FulfillmentOutboundService({request} as any);

    const result=await approved(()=>service.cancel('ATVPDKIKX0DER','ABC123',true));

    const [descriptor,,init]=request.mock.calls[0];
    expect(descriptor.id).toBe('fulfillmentOutbound.cancelOrder.2026-07-04');
    expect(descriptor.method).toBe('PUT');
    expect(descriptor.path).toBe('/fulfillment/outbound/2026-07-04/orders/ABC123/cancel');
    expect(init.body).toEqual({});

    expect(result.verified).toBe(true);
    expect(result.verificationStatus).toBe('verified');
  });

  it('marks cancel pending when the order is not yet CANCELLED',async()=>{
    const request=vi.fn()
      .mockResolvedValueOnce({})
      .mockResolvedValueOnce({order:{orderId:'ABC123',status:'PROCESSING'}});
    const service=new FulfillmentOutboundService({request} as any);

    const result=await approved(()=>service.cancel('ATVPDKIKX0DER','ABC123',true));

    expect(result.verified).toBe(false);
    expect(result.verificationStatus).toBe('pending');
    expect(result.mismatches?.join(' ')).toContain('cancellation accepted');
  });

  it('tracks via the Shipment Tracking API v2026-01-30',async()=>{
    const request=vi.fn().mockResolvedValue({shipments:[]});
    const service=new FulfillmentOutboundService({request} as any);

    await service.tracking('ATVPDKIKX0DER','1Z999AA10123456784','UPS');

    const [descriptor,marketplaceId,init]=request.mock.calls[0];
    expect(descriptor.id).toBe('fulfillmentOutbound.getShipmentTracking.2026-01-30');
    expect(descriptor.method).toBe('GET');
    expect(descriptor.path).toBe('/tracking/2026-01-30/shipments/track');
    expect(marketplaceId).toBe('ATVPDKIKX0DER');
    expect(init.query).toMatchObject({
      'carrierTracking.trackingNumber':'1Z999AA10123456784',
      'carrierTracking.carrierCode':'UPS'
    });
  });

  it('keeps createFulfillmentReturn on the deprecated legacy operation',async()=>{
    const request=vi.fn().mockResolvedValue({payload:{returnItems:[],invalidReturnItems:[]}});
    const service=new FulfillmentOutboundService({request} as any);

    await approved(()=>service.createReturn(
      'ATVPDKIKX0DER',
      'ORDER1',
      {items:[{sellerReturnItemId:'RET1',sellerFulfillmentOrderItemId:'I1',amazonShipmentId:'S1',returnReasonCode:'OTHER'}]},
      true
    ));

    const [descriptor]=request.mock.calls[0];
    expect(descriptor.id).toBe('fulfillmentOutbound.createFulfillmentReturn.2020-07-01');
    expect(descriptor.path).toBe('/fba/outbound/2020-07-01/fulfillmentOrders/ORDER1/return');
  });
});
