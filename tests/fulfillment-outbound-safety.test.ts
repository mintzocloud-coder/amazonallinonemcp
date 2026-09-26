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
