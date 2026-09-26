import { describe, expect, it, vi } from 'vitest';
import { SupplySourcesService } from '../src/domains/supply-sources.js';
import { FulfillmentOutboundService } from '../src/domains/fulfillment-outbound.js';
import { withApprovalGrant } from '../src/security/approval.js';

function approved<T>(fn:()=>T):T {
  return withApprovalGrant({
    approvalId:'logistics-coverage-test',
    toolName:'test',
    sellerId:'SELLER1',
    scopeId:'ATVPDKIKX0DER',
    marketplaceId:'ATVPDKIKX0DER',
    expiresAt:Math.floor(Date.now()/1000)+60
  },fn);
}

describe('Supply Sources archive coverage',()=>{
  it('rejects archival without owner approval',async()=>{
    const request=vi.fn();
    const service=new SupplySourcesService({request} as any);
    await expect(service.archive(
      'ATVPDKIKX0DER','SOURCE1',false
    )).rejects.toThrow();
    expect(request).not.toHaveBeenCalled();
  });

  it('archives a supply source and reports pending verification',async()=>{
    const request=vi.fn().mockResolvedValue({});
    const service=new SupplySourcesService({request} as any);
    const result=await approved(()=>service.archive(
      'ATVPDKIKX0DER','SOURCE1',true
    ));

    expect(result.verified).toBe(false);
    expect(result.verificationStatus).toBe('pending');
    const [descriptor]=request.mock.calls[0];
    expect(descriptor.method).toBe('DELETE');
    expect(descriptor.path).toBe(
      '/supplySources/2020-07-01/supplySources/SOURCE1'
    );
    expect(result.mismatches?.join(' ') ?? '').toContain('irreversible');
  });
});

describe('Fulfillment Outbound offers coverage',()=>{
  it('gets fulfillment offers without mutating anything',async()=>{
    const request=vi.fn().mockResolvedValue({offers:[]});
    const service=new FulfillmentOutboundService({request} as any);
    const body={
      items:[{sellerSku:'SKU1',quantity:1}],
      origin:{countryCode:'US'}
    };
    await service.offers('ATVPDKIKX0DER',body);

    const [descriptor,,init]=request.mock.calls[0];
    expect(descriptor.method).toBe('POST');
    expect(descriptor.path).toBe('/fulfillment/outbound/2026-07-04/offers');
    expect(descriptor.risk).toBe('read');
    expect(init.body).toBe(body);
  });

  it('rejects an offers body whose marketplaceId mismatches the scope',()=>{
    const request=vi.fn();
    const service=new FulfillmentOutboundService({request} as any);
    expect(()=>service.offers(
      'ATVPDKIKX0DER',
      {
        items:[{sellerSku:'SKU1',quantity:1}],
        origin:{countryCode:'US'},
        marketplaceId:'A21TJRUUN4KGV'
      }
    )).toThrow('does not match');
    expect(request).not.toHaveBeenCalled();
  });
});
