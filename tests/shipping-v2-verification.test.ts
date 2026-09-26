import { describe, expect, it, vi } from 'vitest';
import { ShippingV2Service } from '../src/domains/shipping-v2.js';
import { withApprovalGrant } from '../src/security/approval.js';

function approved<T>(fn:()=>T):T {
  return withApprovalGrant({
    approvalId:'shipping-v2-test',
    toolName:'test',
    sellerId:'SELLER1',
    scopeId:'ATVPDKIKX0DER',
    marketplaceId:'ATVPDKIKX0DER',
    expiresAt:Math.floor(Date.now()/1000)+60
  },fn);
}

describe('Shipping v2 safety and evidence',()=>{
  it('passes Amazon idempotency key and verifies purchase response evidence',async()=>{
    const request=vi.fn().mockResolvedValue({
      payload:{
        shipmentId:'SHIP1',
        packageDocumentDetails:[],
        promise:{deliveryWindow:{}}
      }
    });

    const service=new ShippingV2Service({request} as any);
    const result=await approved(()=>service.purchaseShipment(
      'ATVPDKIKX0DER',
      {
        requestToken:'TOKEN1',
        rateId:'RATE1',
        requestedDocumentSpecification:{format:'PDF'}
      },
      true,
      'AmazonShipping_US',
      'owner-operation-123'
    ));

    expect(result.verified).toBe(true);
    expect(result.idempotencyKey).toBe('owner-operation-123');

    const init=request.mock.calls[0][2];
    expect(init.headers).toMatchObject({
      'x-amzn-shipping-business-id':'AmazonShipping_US',
      'x-amzn-IdempotencyKey':'owner-operation-123'
    });
  });

  it('verifies one-click required purchase evidence',async()=>{
    const request=vi.fn().mockResolvedValue({
      payload:{
        shipmentId:'SHIP2',
        packageDocumentDetails:[],
        promise:{},
        carrier:{},
        service:{},
        totalCharge:{value:10,currency:'USD'}
      }
    });

    const service=new ShippingV2Service({request} as any);
    const result=await approved(()=>service.oneClickShipment(
      'ATVPDKIKX0DER',
      {},
      true,
      'AmazonShipping_US'
    ));

    expect(result.verified).toBe(true);
  });

  it('sends no body on cancel and reports pending postcondition verification',async()=>{
    const request=vi.fn().mockResolvedValue({payload:{}});

    const service=new ShippingV2Service({request} as any);
    const result=await approved(()=>service.cancelShipment(
      'ATVPDKIKX0DER',
      'SHIP1',
      true,
      'AmazonShipping_US'
    ));

    expect(result.verified).toBe(false);
    expect(result.verificationStatus).toBe('pending');

    const init=request.mock.calls[0][2];
    expect(init.body).toBeUndefined();
  });
});
