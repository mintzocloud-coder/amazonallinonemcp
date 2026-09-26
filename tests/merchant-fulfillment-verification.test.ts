import { describe, expect, it, vi } from 'vitest';
import { MerchantFulfillmentService } from '../src/domains/merchant-fulfillment.js';
import { withApprovalGrant } from '../src/security/approval.js';

function approved<T>(fn:()=>T):T {
  return withApprovalGrant({
    approvalId:'mfn-test',
    toolName:'test',
    sellerId:'SELLER1',
    scopeId:'ATVPDKIKX0DER',
    marketplaceId:'ATVPDKIKX0DER',
    expiresAt:Math.floor(Date.now()/1000)+60
  },fn);
}

describe('Merchant Fulfillment verification',()=>{
  it('verifies purchased label state on createShipment',async()=>{
    const request=vi.fn().mockResolvedValue({
      payload:{
        ShipmentId:'SHIP1',
        Status:'Purchased'
      }
    });

    const service=new MerchantFulfillmentService({request} as any);
    const result=await approved(()=>service.createShipment(
      'ATVPDKIKX0DER',
      {ShippingServiceId:'SERVICE1',ShipmentRequestDetails:{}},
      true
    ));

    expect(result.verified).toBe(true);
    expect(result.verificationStatus).toBe('verified');
  });

  it('does not claim successful cancellation when refund is rejected',async()=>{
    const request=vi.fn().mockResolvedValue({
      payload:{
        ShipmentId:'SHIP1',
        Status:'RefundRejected'
      }
    });

    const service=new MerchantFulfillmentService({request} as any);
    const result=await approved(()=>service.cancelShipment(
      'ATVPDKIKX0DER',
      'SHIP1',
      true
    ));

    expect(result.verified).toBe(false);
    expect(result.verificationStatus).toBe('pending');
    expect(result.mismatches?.join(' ')).toContain('RefundRejected');
  });
});
