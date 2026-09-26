import { describe, expect, it, vi } from 'vitest';
import { ExternalFulfillmentService } from '../src/domains/external-fulfillment.js';
import { withApprovalGrant } from '../src/security/approval.js';

function approved<T>(fn:()=>T):T {
  return withApprovalGrant({
    approvalId:'external-fulfillment-test',
    toolName:'test',
    sellerId:'SELLER1',
    scopeId:'ATVPDKIKX0DER',
    marketplaceId:'ATVPDKIKX0DER',
    expiresAt:Math.floor(Date.now()/1000)+60
  },fn);
}

describe('External Fulfillment verification',()=>{
  it('verifies created package against shipment read-back',async()=>{
    const body={
      packages:[{
        id:'PKG1',
        dimensions:{
          length:{value:'10',dimensionUnit:'CM'},
          width:{value:'10',dimensionUnit:'CM'},
          height:{value:'10',dimensionUnit:'CM'}
        },
        weight:{value:'200',weightUnit:'G'},
        packageLineItems:[]
      }]
    };

    const request=vi.fn()
      .mockResolvedValueOnce(undefined)
      .mockResolvedValueOnce({
        id:'SHIP1',
        status:'PACKAGE_CREATED',
        packages:body.packages
      });

    const service=new ExternalFulfillmentService({request} as any);
    const result=await approved(()=>service.createPackages(
      'ATVPDKIKX0DER',
      'SHIP1',
      body,
      true
    ));

    expect(result.verified).toBe(true);
    expect(result.verificationStatus).toBe('verified');
  });

  it('marks package status update pending when shipment read-back differs',async()=>{
    const request=vi.fn()
      .mockResolvedValueOnce(undefined)
      .mockResolvedValueOnce({
        id:'SHIP1',
        packages:[{
          id:'PKG1',
          status:'SHIPPED',
          subStatus:'PICKED_UP'
        }]
      });

    const service=new ExternalFulfillmentService({request} as any);
    const result=await approved(()=>service.updatePackageStatus(
      'ATVPDKIKX0DER',
      'SHIP1',
      'PKG1',
      {
        status:'DELIVERED',
        subStatus:'DELIVERED'
      },
      true
    ));

    expect(result.verified).toBe(false);
    expect(result.verificationStatus).toBe('pending');
  });
});
