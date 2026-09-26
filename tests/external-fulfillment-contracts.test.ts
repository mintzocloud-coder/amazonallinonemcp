import { describe, expect, it, vi } from 'vitest';
import { ExternalFulfillmentService } from '../src/domains/external-fulfillment.js';
import { withApprovalGrant } from '../src/security/approval.js';

function approved<T>(fn:()=>T):T {
  return withApprovalGrant({
    approvalId:'external-test',
    toolName:'external_fulfillment_test',
    sellerId:'SELLER1',
    scopeId:'ATVPDKIKX0DER',
    marketplaceId:'ATVPDKIKX0DER',
    expiresAt:Math.floor(Date.now()/1000)+60
  },fn);
}

describe('External Fulfillment contracts',()=>{
  it('sends required processShipment operation query and verifies status',async()=>{
    const request=vi.fn()
      .mockResolvedValueOnce(undefined)
      .mockResolvedValueOnce({
        id:'SHIP1',
        status:'CONFIRMED',
        packages:[]
      });

    const service=new ExternalFulfillmentService({request} as any);

    const result=await approved(()=>service.processShipment(
      'ATVPDKIKX0DER',
      'SHIP1',
      'CONFIRM',
      {lineItems:[]},
      true
    ));

    expect(result.verified).toBe(true);
    expect(request.mock.calls[0][2]).toMatchObject({
      query:{operation:'CONFIRM'},
      body:{lineItems:[]}
    });
  });

  it('treats batchInventory as approval-gated mutation with pending evidence',async()=>{
    const request=vi.fn().mockResolvedValue({responses:[]});
    const service=new ExternalFulfillmentService({request} as any);

    await expect(service.batchInventory(
      'ATVPDKIKX0DER',
      {requests:[{method:'GET',uri:'/inventory/fetch'}]},
      true
    )).rejects.toThrow(/Runtime owner approval required/);

    const result=await approved(()=>service.batchInventory(
      'ATVPDKIKX0DER',
      {requests:[{method:'GET',uri:'/inventory/fetch'}]},
      true
    ));

    expect(result.verified).toBe(false);
    expect(result.verificationStatus).toBe('pending');
  });

  it('generates invoice without request body and verifies retrieval',async()=>{
    const request=vi.fn()
      .mockResolvedValueOnce({document:{format:'PDF',content:'abc'}})
      .mockResolvedValueOnce({document:{format:'PDF',content:'abc'}});

    const service=new ExternalFulfillmentService({request} as any);
    const result=await approved(()=>service.generateInvoice(
      'ATVPDKIKX0DER',
      'SHIP1',
      true
    ));

    expect(result.verified).toBe(true);
    // exact method+path contract for both operations:
    // POST .../invoice (generateInvoice) then GET .../invoice (retrieveInvoice read-back)
    expect(request.mock.calls[0][0].method).toBe('POST');
    expect(request.mock.calls[0][0].path).toBe(
      '/externalFulfillment/2024-09-11/shipments/SHIP1/invoice'
    );
    expect(request.mock.calls[1][0].method).toBe('GET');
    expect(request.mock.calls[1][0].path).toBe(
      '/externalFulfillment/2024-09-11/shipments/SHIP1/invoice'
    );
    expect(request.mock.calls[0][2]).toBeUndefined();
  });
});
