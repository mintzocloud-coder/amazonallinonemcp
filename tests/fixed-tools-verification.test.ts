import { describe, expect, it, vi } from 'vitest';
import { ReportsService } from '../src/domains/reports.js';
import { DataKioskService } from '../src/domains/data-kiosk.js';
import { AmazonAsyncJobsService } from '../src/jobs/amazon-async-service.js';
import { MemoryJobStore } from '../src/jobs/job-store.js';
import { withApprovalGrant } from '../src/security/approval.js';
import { PolicyError } from '../src/core/policy.js';

const MID='ATVPDKIKX0DER';

function approved<T>(fn:()=>T):T {
  return withApprovalGrant({
    approvalId:'fixed-tools-test',
    toolName:'test',
    sellerId:'SELLER1',
    scopeId:MID,
    marketplaceId:MID,
    expiresAt:Math.floor(Date.now()/1000)+60
  },fn);
}

function mockClient(...responses:unknown[]) {
  const request=vi.fn();
  responses.forEach(r=>request.mockResolvedValueOnce(r));
  return { request, client:{ request } as any };
}

describe('start_report approval gate and contract',()=>{
  const input={reportType:'GET_FLAT_FILE_ALL_ORDERS_DATA_BY_LAST_UPDATE_GENERAL'};

  it('rejects without approval and makes no HTTP call',async()=>{
    const { request, client }=mockClient();
    const service=new ReportsService(client,new MemoryJobStore(),'SELLER1');
    await expect(service.start(MID,input,false)).rejects.toBeInstanceOf(PolicyError);
    expect(request).not.toHaveBeenCalled();
  });

  it('POSTs to the official createReport path with approval',async()=>{
    const { request, client }=mockClient({reportId:'RPT1'});
    const service=new ReportsService(client,new MemoryJobStore(),'SELLER1');
    const result=await approved(()=>service.start(MID,input,true));
    expect(request).toHaveBeenCalledTimes(1);
    const [op,marketplace,opts]=request.mock.calls[0];
    expect(op.method).toBe('POST');
    expect(op.path).toBe('/reports/2021-06-30/reports');
    expect(marketplace).toBe(MID);
    expect(opts.body.reportType).toBe(input.reportType);
    expect(opts.body.marketplaceIds).toEqual([MID]);
    expect((result as {reportId?:string}).reportId).toBe('RPT1');
  });
});

describe('create_data_kiosk_query approval gate and contract',()=>{
  it('rejects without approval and makes no HTTP call',async()=>{
    const { request, client }=mockClient();
    const service=new DataKioskService(client);
    // create() throws synchronously (not async), so assert on the throw itself.
    expect(()=>service.create(MID,'query { x }',false)).toThrow(PolicyError);
    expect(request).not.toHaveBeenCalled();
  });

  it('POSTs to the official createQuery path with approval',async()=>{
    const { request, client }=mockClient({queryId:'Q1'});
    const service=new DataKioskService(client);
    await approved(()=>service.create(MID,'query { x }',true));
    expect(request).toHaveBeenCalledTimes(1);
    const [op,marketplace,opts]=request.mock.calls[0];
    expect(op.method).toBe('POST');
    expect(op.path).toBe('/dataKiosk/2023-11-15/queries');
    expect(marketplace).toBe(MID);
    expect(opts.body).toEqual({query:'query { x }'});
  });
});

describe('start_data_kiosk_query_job approval gate',()=>{
  function makeJobs(request:ReturnType<typeof vi.fn>) {
    const dataKiosk=new DataKioskService({request} as any);
    const jobs=new AmazonAsyncJobsService(
      new MemoryJobStore(),'SELLER1',dataKiosk,{} as any
    );
    return jobs;
  }

  it('rejects without approval and makes no HTTP call',async()=>{
    const request=vi.fn();
    const jobs=makeJobs(request);
    await expect(jobs.startDataKioskQuery(MID,'query { x }',false))
      .rejects.toBeInstanceOf(PolicyError);
    expect(request).not.toHaveBeenCalled();
  });

  it('starts the Amazon query with approval',async()=>{
    const request=vi.fn().mockResolvedValue({queryId:'Q1'});
    const jobs=makeJobs(request);
    const result=await approved(()=>jobs.startDataKioskQuery(MID,'query { x }',true));
    expect(request).toHaveBeenCalledTimes(1);
    const [op,,opts]=request.mock.calls[0];
    expect(op.method).toBe('POST');
    expect(op.path).toBe('/dataKiosk/2023-11-15/queries');
    expect(opts.body).toEqual({query:'query { x }'});
    expect(result.queryId).toBe('Q1');
    expect(result.jobId).toBeTruthy();
  });
});
