import { describe, expect, it, vi } from 'vitest';
import { ServicesService } from '../src/domains/services.js';
import { withApprovalGrant } from '../src/security/approval.js';

function approved<T>(fn:()=>T):T {
  return withApprovalGrant({
    approvalId:'services-test',
    toolName:'test',
    sellerId:'SELLER1',
    scopeId:'ATVPDKIKX0DER',
    marketplaceId:'ATVPDKIKX0DER',
    expiresAt:Math.floor(Date.now()/1000)+60
  },fn);
}

describe('Services API contract and verification',()=>{
  it('cancels without a request body and verifies CANCELLED status',async()=>{
    const request=vi.fn()
      .mockResolvedValueOnce({})
      .mockResolvedValueOnce({
        payload:{
          serviceJobId:'JOB1',
          serviceJobStatus:'CANCELLED'
        }
      });

    const service=new ServicesService({request} as any);
    const result=await approved(()=>service.cancelJob(
      'ATVPDKIKX0DER',
      'JOB1',
      true
    ));

    expect(result.verified).toBe(true);
    const firstInit=request.mock.calls[0][2];
    expect(firstInit.body).toBeUndefined();
  });

  it('does not claim completion when job status has not reached COMPLETED',async()=>{
    const request=vi.fn()
      .mockResolvedValueOnce({})
      .mockResolvedValueOnce({
        payload:{
          serviceJobId:'JOB1',
          serviceJobStatus:'NOT_SERVICED'
        }
      });

    const service=new ServicesService({request} as any);
    const result=await approved(()=>service.completeJob(
      'ATVPDKIKX0DER',
      'JOB1',
      true
    ));

    expect(result.verified).toBe(false);
    expect(result.verificationStatus).toBe('pending');
  });

  it('verifies newly created appointment appears on the service job',async()=>{
    const request=vi.fn()
      .mockResolvedValueOnce({appointmentId:'APT2'})
      .mockResolvedValueOnce({
        payload:{
          serviceJobId:'JOB1',
          serviceJobStatus:'NOT_SERVICED',
          appointments:[
            {appointmentId:'APT2',appointmentStatus:'ACTIVE'}
          ]
        }
      });

    const service=new ServicesService({request} as any);
    const result=await approved(()=>service.addAppointment(
      'ATVPDKIKX0DER',
      'JOB1',
      {appointmentTime:{startTime:'2026-10-01T10:00:00Z'}},
      true
    ));

    expect(result.verified).toBe(true);
  });
});
