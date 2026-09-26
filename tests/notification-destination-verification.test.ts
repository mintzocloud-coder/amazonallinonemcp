import { describe, expect, it, vi } from 'vitest';
import { NotificationDestinationsService } from '../src/domains/notification-destinations.js';
import { withApprovalGrant } from '../src/security/approval.js';

function approved<T>(fn:()=>T):T {
  return withApprovalGrant({
    approvalId:'notification-destination-test',
    toolName:'test',
    sellerId:'SELLER1',
    scopeId:'ATVPDKIKX0DER',
    marketplaceId:'ATVPDKIKX0DER',
    expiresAt:Math.floor(Date.now()/1000)+60
  },fn);
}

describe('Notification destination verification',()=>{
  it('verifies created destination by GET',async()=>{
    const payload={
      destinationId:'DEST1',
      name:'orders',
      resource:{
        sqs:{arn:'arn:aws:sqs:us-east-1:123:queue'}
      }
    };

    const request=vi.fn()
      .mockResolvedValueOnce({payload})
      .mockResolvedValueOnce({payload});

    const service=new NotificationDestinationsService({request} as any);
    const result=await approved(()=>service.create(
      'ATVPDKIKX0DER',
      {
        name:'orders',
        resourceSpecification:{
          sqs:{arn:'arn:aws:sqs:us-east-1:123:queue'}
        }
      },
      true
    ));

    expect(result.verified).toBe(true);
  });

  it('verifies deleted destination is absent from list',async()=>{
    const request=vi.fn()
      .mockResolvedValueOnce({})
      .mockResolvedValueOnce({
        payload:[
          {destinationId:'OTHER',name:'other',resource:{}}
        ]
      });

    const service=new NotificationDestinationsService({request} as any);
    const result=await approved(()=>service.delete(
      'ATVPDKIKX0DER',
      'DEST1',
      true
    ));

    expect(result.verified).toBe(true);
  });
});
