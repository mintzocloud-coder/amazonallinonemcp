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

describe('MCF scope and return verification',()=>{
  it('rejects a body marketplaceId outside authenticated tool scope',async()=>{
    const request=vi.fn();
    const service=new FulfillmentOutboundService({request} as any);

    await expect(service.preview(
      'ATVPDKIKX0DER',
      {
        marketplaceId:'A2EUQ1WTGCTBG2',
        address:{
          name:'A',
          addressLine1:'1 Main',
          postalCode:'98101',
          countryCode:'US'
        },
        items:[]
      }
    )).rejects.toThrow(/marketplaceId does not match/);

    expect(request).not.toHaveBeenCalled();
  });

  it('verifies a return when every requested sellerReturnItemId is accounted for',async()=>{
    const request=vi.fn().mockResolvedValue({
      payload:{
        returnItems:[
          {sellerReturnItemId:'RET-1'}
        ],
        invalidReturnItems:[
          {sellerReturnItemId:'RET-2'}
        ],
        returnAuthorizations:[]
      }
    });
    const service=new FulfillmentOutboundService({request} as any);

    const result=await approved(()=>service.createReturn(
      'ATVPDKIKX0DER',
      'ORDER-1',
      {
        items:[
          {
            sellerReturnItemId:'RET-1',
            sellerFulfillmentOrderItemId:'ITEM-1',
            amazonShipmentId:'SHIP-1',
            returnReasonCode:'OTHER'
          },
          {
            sellerReturnItemId:'RET-2',
            sellerFulfillmentOrderItemId:'ITEM-2',
            amazonShipmentId:'SHIP-2',
            returnReasonCode:'OTHER'
          }
        ]
      },
      true
    ));

    expect(result.verified).toBe(true);
    expect(result.verificationStatus).toBe('verified');
  });

  it('marks return pending if Amazon response omits a requested return item',async()=>{
    const request=vi.fn().mockResolvedValue({
      payload:{
        returnItems:[
          {sellerReturnItemId:'RET-1'}
        ],
        invalidReturnItems:[]
      }
    });
    const service=new FulfillmentOutboundService({request} as any);

    const result=await approved(()=>service.createReturn(
      'ATVPDKIKX0DER',
      'ORDER-1',
      {
        items:[
          {
            sellerReturnItemId:'RET-1',
            sellerFulfillmentOrderItemId:'ITEM-1',
            amazonShipmentId:'SHIP-1',
            returnReasonCode:'OTHER'
          },
          {
            sellerReturnItemId:'RET-2',
            sellerFulfillmentOrderItemId:'ITEM-2',
            amazonShipmentId:'SHIP-2',
            returnReasonCode:'OTHER'
          }
        ]
      },
      true
    ));

    expect(result.verified).toBe(false);
    expect(result.verificationStatus).toBe('pending');
    expect(result.mismatches?.join(' ')).toContain('RET-2');
  });
});
