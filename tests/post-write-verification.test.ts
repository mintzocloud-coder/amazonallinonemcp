import { describe, expect, it, vi } from 'vitest';
import { SupplySourcesService } from '../src/domains/supply-sources.js';
import { FulfillmentOutboundService } from '../src/domains/fulfillment-outbound.js';
import { AwdService } from '../src/domains/awd.js';
import { withApprovalGrant } from '../src/security/approval.js';

function approved<T>(fn:()=>T):T {
  return withApprovalGrant({
    approvalId:'verification-test',
    toolName:'test',
    sellerId:'SELLER1',
    scopeId:'ATVPDKIKX0DER',
    marketplaceId:'ATVPDKIKX0DER',
    expiresAt:Math.floor(Date.now()/1000)+60
  },fn);
}

describe('post-write domain verification',()=>{
  it('verifies Supply Source creation by authoritative GET',async()=>{
    const request=vi.fn()
      .mockResolvedValueOnce({
        supplySourceId:'SOURCE1',
        supplySourceCode:'CODE1'
      })
      .mockResolvedValueOnce({
        supplySourceId:'SOURCE1',
        supplySourceCode:'CODE1',
        status:'Active'
      });

    const service=new SupplySourcesService({request} as any);
    const result=await approved(()=>service.create(
      'ATVPDKIKX0DER',
      {alias:'Main warehouse'},
      true
    ));

    expect(result.verified).toBe(true);
    expect(result.verificationStatus).toBe('verified');
    expect(request).toHaveBeenCalledTimes(2);
  });

  it('marks MCF cancellation pending when read-back is not Cancelled yet',async()=>{
    const request=vi.fn()
      .mockResolvedValueOnce({})
      .mockResolvedValueOnce({
        payload:{
          fulfillmentOrder:{
            sellerFulfillmentOrderId:'MCF1',
            fulfillmentOrderStatus:'Processing'
          }
        }
      });

    const service=new FulfillmentOutboundService({request} as any);
    const result=await approved(()=>service.cancel(
      'ATVPDKIKX0DER',
      'MCF1',
      true
    ));

    expect(result.verified).toBe(false);
    expect(result.verificationStatus).toBe('pending');
    expect(result.mismatches?.join(' ')).toMatch(/Processing/);
  });

  it('verifies AWD inbound creation and documented DRAFT status',async()=>{
    const body={
      externalReferenceId:'OWNER-REF',
      originAddress:{
        name:'Warehouse',
        addressLine1:'1 Main St',
        city:'Seattle',
        stateOrRegion:'WA',
        postalCode:'98101',
        countryCode:'US'
      },
      packagesToInbound:[{
        count:1,
        distributionPackage:{
          type:'CASE',
          contents:{products:[{sku:'SKU1',quantity:1}]}
        }
      }]
    };

    const request=vi.fn()
      .mockResolvedValueOnce({orderId:'AWD1'})
      .mockResolvedValueOnce({
        orderId:'AWD1',
        orderStatus:'DRAFT',
        ...body
      });

    const service=new AwdService({request} as any);
    const result=await approved(()=>service.createInbound(
      'ATVPDKIKX0DER',
      body,
      true
    ));

    expect(result.verified).toBe(true);
    expect(result.verificationStatus).toBe('verified');
  });

  it('reconstructs AWD inbound update body from authoritative current order',async()=>{
    const current={
      orderId:'AWD1',
      orderStatus:'DRAFT',
      createdAt:'2026-09-26T00:00:00.000Z',
      updatedAt:'2026-09-26T00:00:00.000Z',
      externalReferenceId:'OLD',
      originAddress:{
        name:'Warehouse',
        addressLine1:'1 Main St',
        stateOrRegion:'WA',
        countryCode:'US'
      },
      packagesToInbound:[{
        count:1,
        distributionPackage:{
          type:'CASE',
          contents:{products:[{sku:'SKU1',quantity:1}]},
          measurements:{
            weight:{unitOfMeasurement:'POUNDS',weight:1}
          }
        }
      }]
    };

    const request=vi.fn()
      .mockResolvedValueOnce(current)
      .mockResolvedValueOnce({orderId:'AWD1'})
      .mockResolvedValueOnce({
        ...current,
        externalReferenceId:'NEW'
      });

    const service=new AwdService({request} as any);
    const result=await approved(()=>service.updateInbound(
      'ATVPDKIKX0DER',
      'AWD1',
      {externalReferenceId:'NEW'},
      true
    ));

    const writeCall=request.mock.calls[1];
    expect(writeCall[2].body).toMatchObject({
      orderId:'AWD1',
      orderStatus:'DRAFT',
      createdAt:'2026-09-26T00:00:00.000Z',
      externalReferenceId:'NEW'
    });
    expect(result.verified).toBe(true);
  });

});
