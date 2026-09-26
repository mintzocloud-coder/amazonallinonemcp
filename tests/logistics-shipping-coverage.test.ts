import { describe, expect, it, vi } from 'vitest';
import { ShippingV2Service } from '../src/domains/shipping-v2.js';
import { withApprovalGrant } from '../src/security/approval.js';

function approved<T>(fn:()=>T):T {
  return withApprovalGrant({
    approvalId:'shipping-coverage-test',
    toolName:'test',
    sellerId:'SELLER1',
    scopeId:'ATVPDKIKX0DER',
    marketplaceId:'ATVPDKIKX0DER',
    expiresAt:Math.floor(Date.now()/1000)+60
  },fn);
}

describe('Shipping v2 logistics coverage',()=>{
  it('rejects claim creation without owner approval',async()=>{
    const request=vi.fn();
    const service=new ShippingV2Service({request} as any);
    await expect(service.createClaim(
      'ATVPDKIKX0DER',
      {trackingId:'T1',claimReason:'LOST_IN_TRANSIT',settlementType:'REFUND'},
      false,
      'AmazonShipping_US'
    )).rejects.toThrow();
    expect(request).not.toHaveBeenCalled();
  });

  it('creates a claim and verifies the returned claim ID',async()=>{
    const request=vi.fn().mockResolvedValue({claimId:'CLAIM1'});
    const service=new ShippingV2Service({request} as any);
    const result=await approved(()=>service.createClaim(
      'ATVPDKIKX0DER',
      {trackingId:'T1',claimReason:'DAMAGED_IN_TRANSIT',settlementType:'REFUND'},
      true,
      'AmazonShipping_US'
    ));

    expect(result.verified).toBe(true);
    const [descriptor,,init]=request.mock.calls[0];
    expect(descriptor.path).toBe('/shipping/v2/claims');
    expect(descriptor.method).toBe('POST');
    expect(init.headers).toMatchObject({
      'x-amzn-shipping-business-id':'AmazonShipping_US'
    });
  });

  it('flags claim verification when the claim ID is missing',async()=>{
    const request=vi.fn().mockResolvedValue({});
    const service=new ShippingV2Service({request} as any);
    const result=await approved(()=>service.createClaim(
      'ATVPDKIKX0DER',
      {trackingId:'T1',claimReason:'LOST_IN_TRANSIT',settlementType:'CERTIFICATE_OF_FACT'},
      true
    ));

    expect(result.verified).toBe(false);
    expect(result.mismatches?.join(' ') ?? '').toContain('claimId');
  });

  it('submits NDR feedback and reports pending verification for the 204',async()=>{
    const request=vi.fn().mockResolvedValue(undefined);
    const service=new ShippingV2Service({request} as any);
    const body={trackingId:'T1',ndrAction:'RESCHEDULE'};
    const result=await approved(()=>service.submitNdrFeedback(
      'ATVPDKIKX0DER',body,true,'AmazonShipping_US'
    ));

    expect(result.verified).toBe(false);
    expect(result.verificationStatus).toBe('pending');
    const [descriptor,,init]=request.mock.calls[0];
    expect(descriptor.path).toBe('/shipping/v2/ndrFeedback');
    expect(descriptor.method).toBe('POST');
    expect(init.body).toBe(body);
    expect(init.headers).toMatchObject({
      'x-amzn-shipping-business-id':'AmazonShipping_US'
    });
  });

  it('generates a collection form with an idempotency key header',async()=>{
    const request=vi.fn().mockResolvedValue({collectionsFormDocument:{}});
    const service=new ShippingV2Service({request} as any);
    const body={carrierId:'CARRIER1'};
    const result=await approved(()=>service.generateCollectionForm(
      'ATVPDKIKX0DER',body,true,'AmazonShipping_US','owner-op-1'
    ));

    expect(result.verified).toBe(true);
    expect(result.idempotencyKey).toBe('owner-op-1');
    const [descriptor,,init]=request.mock.calls[0];
    expect(descriptor.path).toBe('/shipping/v2/collectionForms');
    expect(init.headers).toMatchObject({
      'x-amzn-shipping-business-id':'AmazonShipping_US',
      'x-amzn-IdempotencyKey':'owner-op-1'
    });
    expect(init.body).toBe(body);
  });

  it('fetches collection form history with a PUT body',async()=>{
    const request=vi.fn().mockResolvedValue({collectionFormsHistoryRecordList:[]});
    const service=new ShippingV2Service({request} as any);
    const body={maxResults:10,carrierId:'CARRIER1'};
    await service.getCollectionFormHistory('ATVPDKIKX0DER',body,'AmazonShipping_US');

    const [descriptor,,init]=request.mock.calls[0];
    expect(descriptor.method).toBe('PUT');
    expect(descriptor.path).toBe('/shipping/v2/collectionForms/history');
    expect(init.body).toBe(body);
    expect(init.headers).toMatchObject({
      'x-amzn-shipping-business-id':'AmazonShipping_US'
    });
  });

  it('gets one collection form by ID',async()=>{
    const request=vi.fn().mockResolvedValue({collectionsFormDocument:{}});
    const service=new ShippingV2Service({request} as any);
    await service.getCollectionForm('ATVPDKIKX0DER','FORM1');

    const [descriptor]=request.mock.calls[0];
    expect(descriptor.method).toBe('GET');
    expect(descriptor.path).toBe('/shipping/v2/collectionForms/FORM1');
  });

  it('gets unmanifested shipments with a PUT body',async()=>{
    const request=vi.fn().mockResolvedValue({unmanifestedCarrierInformationList:[]});
    const service=new ShippingV2Service({request} as any);
    const body={clientReferenceDetails:[]};
    await service.getUnmanifestedShipments('ATVPDKIKX0DER',body);

    const [descriptor,,init]=request.mock.calls[0];
    expect(descriptor.method).toBe('PUT');
    expect(descriptor.path).toBe('/shipping/v2/unmanifestedShipments');
    expect(init.body).toBe(body);
  });

  it('rejects carrier account linking without owner approval',async()=>{
    const request=vi.fn();
    const service=new ShippingV2Service({request} as any);
    await expect(service.linkCarrierAccount(
      'ATVPDKIKX0DER','CARRIER1',
      {carrierAccountType:'TYPE1',carrierAccountAttributes:[]},
      false
    )).rejects.toThrow();
    expect(request).not.toHaveBeenCalled();
  });

  it('links a carrier account and verifies the account ID',async()=>{
    const request=vi.fn().mockResolvedValue({
      accountId:'ACC1',
      registrationStatus:'REGISTERED'
    });
    const service=new ShippingV2Service({request} as any);
    const body={carrierAccountType:'TYPE1',carrierAccountAttributes:[]};
    const result=await approved(()=>service.linkCarrierAccount(
      'ATVPDKIKX0DER','CARRIER1',body,true,'AmazonShipping_US'
    ));

    expect(result.verified).toBe(true);
    const [descriptor,,init]=request.mock.calls[0];
    expect(descriptor.method).toBe('POST');
    expect(descriptor.path).toBe('/shipping/v2/carrierAccounts/CARRIER1');
    expect(init.body).toBe(body);
    expect(init.headers).toMatchObject({
      'x-amzn-shipping-business-id':'AmazonShipping_US'
    });
  });

  it('unlinks a carrier account and verifies isUnlinked',async()=>{
    const request=vi.fn().mockResolvedValue({isUnlinked:true});
    const service=new ShippingV2Service({request} as any);
    const result=await approved(()=>service.unlinkCarrierAccount(
      'ATVPDKIKX0DER','CARRIER1',{accountId:'ACC1'},true
    ));

    expect(result.verified).toBe(true);
    const [descriptor,,init]=request.mock.calls[0];
    expect(descriptor.method).toBe('PUT');
    expect(descriptor.path).toBe('/shipping/v2/carrierAccounts/CARRIER1/unlink');
    expect(init.body).toMatchObject({accountId:'ACC1'});
  });

  it('flags unlink verification when isUnlinked is not confirmed',async()=>{
    const request=vi.fn().mockResolvedValue({isUnlinked:false});
    const service=new ShippingV2Service({request} as any);
    const result=await approved(()=>service.unlinkCarrierAccount(
      'ATVPDKIKX0DER','CARRIER1',{},true
    ));

    expect(result.verified).toBe(false);
    expect(result.mismatches?.join(' ') ?? '').toContain('isUnlinked');
  });

  it('gets access points with CSV access point types',async()=>{
    const request=vi.fn().mockResolvedValue({payload:{}});
    const service=new ShippingV2Service({request} as any);
    await service.getAccessPoints(
      'ATVPDKIKX0DER',
      ['PICKUP','DROP_OFF'],
      'US',
      '90210',
      'AmazonShipping_US'
    );

    const [descriptor,,init]=request.mock.calls[0];
    expect(descriptor.method).toBe('GET');
    expect(descriptor.path).toBe('/shipping/v2/accessPoints');
    expect(init.query).toMatchObject({
      accessPointTypes:'PICKUP,DROP_OFF',
      countryCode:'US',
      postalCode:'90210'
    });
    expect(init.headers).toMatchObject({
      'x-amzn-shipping-business-id':'AmazonShipping_US'
    });
  });
});
