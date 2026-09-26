import { describe, expect, it, vi } from 'vitest';
import { ReportsService } from '../src/domains/reports.js';
import { MemoryJobStore } from '../src/jobs/job-store.js';
import { withApprovalGrant } from '../src/security/approval.js';

function approved<T>(fn:()=>T):T {
  return withApprovalGrant({
    approvalId:'report-cancel-test',
    toolName:'test',
    sellerId:'SELLER1',
    scopeId:'ATVPDKIKX0DER',
    marketplaceId:'ATVPDKIKX0DER',
    expiresAt:Math.floor(Date.now()/1000)+60
  },fn);
}

describe('Report cancellation verification',()=>{
  it('verifies CANCELLED report status',async()=>{
    const request=vi.fn()
      .mockResolvedValueOnce(undefined)
      .mockResolvedValueOnce({
        reportId:'REPORT1',
        processingStatus:'CANCELLED'
      });

    const service=new ReportsService(
      {request} as any,
      new MemoryJobStore(),
      'SELLER1'
    );

    const result=await approved(()=>service.cancel(
      'ATVPDKIKX0DER',
      'REPORT1',
      true
    ));

    expect(result.verified).toBe(true);
  });

  it('does not claim cancellation when report is already DONE',async()=>{
    const request=vi.fn()
      .mockResolvedValueOnce(undefined)
      .mockResolvedValueOnce({
        reportId:'REPORT1',
        processingStatus:'DONE'
      });

    const service=new ReportsService(
      {request} as any,
      new MemoryJobStore(),
      'SELLER1'
    );

    const result=await approved(()=>service.cancel(
      'ATVPDKIKX0DER',
      'REPORT1',
      true
    ));

    expect(result.verified).toBe(false);
    expect(result.verificationStatus).toBe('pending');
  });
});
