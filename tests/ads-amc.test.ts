import { describe, expect, it, vi } from 'vitest';
import { AmcService } from '../src/ads/amc.js';
import { withApprovalGrant } from '../src/security/approval.js';

function grant(toolName:string) {
  return {
    approvalId:'ads-amc-test',
    toolName,
    sellerId:'SELLER1',
    scopeId:'PROFILE1',
    marketplaceId:'PROFILE1',
    expiresAt:Math.floor(Date.now()/1000)+60
  };
}

describe('Amazon Marketing Cloud',()=>{
  it('creates a workflow and verifies the read-back',async()=>{
    const request=vi.fn()
      .mockResolvedValueOnce({code:'SUCCESS'})
      .mockResolvedValueOnce({
        workflowId:'my-first-workflow',
        sqlQuery:'SELECT 1'
      });
    const service=new AmcService({request} as any);

    await expect(service.createWorkflow('PROFILE1',{
      instanceId:'INST1',
      workflowId:'my-first-workflow',
      sqlQuery:'SELECT 1',
      approved:true
    })).rejects.toThrow(/Runtime owner approval required/);

    const result=await withApprovalGrant(grant('ads_amc_create_workflow'),()=>
      service.createWorkflow('PROFILE1',{
        instanceId:'INST1',
        workflowId:'my-first-workflow',
        sqlQuery:'SELECT 1',
        distinctUserCountColumn:'du_count',
        advertiserId:'ADV1',
        marketplaceId:'ATVPDKIKX0DER',
        approved:true
      })
    );
    expect(result.verified).toBe(true);
    expect(result.workflowId).toBe('my-first-workflow');
    const createOp=request.mock.calls[0][0];
    expect(createOp.id).toBe('ads.amc.createWorkflow');
    expect(createOp.method).toBe('POST');
    expect(createOp.path).toBe('/amc/reporting/INST1/workflows');
    expect(request.mock.calls[0][2].body).toMatchObject({
      workflowId:'my-first-workflow',
      sqlQuery:'SELECT 1',
      distinctUserCountColumn:'du_count'
    });
    expect(request.mock.calls[0][2].headers).toMatchObject({
      'Amazon-Advertising-API-AdvertiserId':'ADV1',
      'Amazon-Advertising-API-MarketplaceId':'ATVPDKIKX0DER'
    });
  });

  it('rejects workflow ids outside the official character set',async()=>{
    const request=vi.fn();
    const service=new AmcService({request} as any);
    await withApprovalGrant(grant('ads_amc_create_workflow'),async()=>{
      await expect(service.createWorkflow('PROFILE1',{
        instanceId:'INST1',
        workflowId:'bad id with spaces',
        sqlQuery:'SELECT 1',
        approved:true
      })).rejects.toThrow(/Invalid AMC workflowId/);
    });
    expect(request).not.toHaveBeenCalled();
  });

  it('lists and gets workflows by path-bound ids',async()=>{
    const request=vi.fn()
      .mockResolvedValueOnce([{workflowId:'wf1'}])
      .mockResolvedValueOnce({workflowId:'wf1',sqlQuery:'SELECT 1'});
    const service=new AmcService({request} as any);

    await service.listWorkflows('PROFILE1','INST1');
    expect(request.mock.calls[0][0]).toMatchObject({
      id:'ads.amc.listWorkflows',
      method:'GET',
      path:'/amc/reporting/INST1/workflows'
    });

    await service.getWorkflow('PROFILE1','INST1','wf1');
    expect(request.mock.calls[1][0]).toMatchObject({
      id:'ads.amc.getWorkflow',
      method:'GET',
      path:'/amc/reporting/INST1/workflows/wf1'
    });
  });

  it('updates a workflow with approval and read-back',async()=>{
    const request=vi.fn()
      .mockResolvedValueOnce({code:'SUCCESS'})
      .mockResolvedValueOnce({workflowId:'wf1',sqlQuery:'SELECT 2'});
    const service=new AmcService({request} as any);

    await expect(service.updateWorkflow('PROFILE1',{
      instanceId:'INST1',
      workflowId:'wf1',
      sqlQuery:'SELECT 2',
      approved:true
    })).rejects.toThrow(/Runtime owner approval required/);

    const result=await withApprovalGrant(grant('ads_amc_update_workflow'),()=>
      service.updateWorkflow('PROFILE1',{
        instanceId:'INST1',
        workflowId:'wf1',
        sqlQuery:'SELECT 2',
        approved:true
      })
    );
    expect(result.verified).toBe(true);
    const updateOp=request.mock.calls[0][0];
    expect(updateOp.id).toBe('ads.amc.updateWorkflow');
    expect(updateOp.method).toBe('PUT');
    expect(updateOp.path).toBe('/amc/reporting/INST1/workflows/wf1');
    expect(request.mock.calls[0][2].body).toMatchObject({sqlQuery:'SELECT 2'});
  });

  it('deletes a workflow with approval (no read-back; resource is gone)',async()=>{
    const request=vi.fn().mockResolvedValueOnce({code:'SUCCESS'});
    const service=new AmcService({request} as any);

    await expect(service.deleteWorkflow('PROFILE1',{
      instanceId:'INST1',
      workflowId:'wf1',
      approved:true
    })).rejects.toThrow(/Runtime owner approval required/);

    const result=await withApprovalGrant(grant('ads_amc_delete_workflow'),()=>
      service.deleteWorkflow('PROFILE1',{
        instanceId:'INST1',
        workflowId:'wf1',
        approved:true
      })
    );
    expect(result.deleted).toBe(true);
    expect(request).toHaveBeenCalledTimes(1);
    const deleteOp=request.mock.calls[0][0];
    expect(deleteOp.id).toBe('ads.amc.deleteWorkflow');
    expect(deleteOp.method).toBe('DELETE');
    expect(deleteOp.path).toBe('/amc/reporting/INST1/workflows/wf1');
  });

  it('creates, lists, gets and updates schedules',async()=>{
    const request=vi.fn()
      .mockResolvedValueOnce({code:'SUCCESS'})
      .mockResolvedValueOnce({
        scheduleId:'sched1',
        workflowId:'wf1',
        scheduleEnabled:true
      })
      .mockResolvedValueOnce([{scheduleId:'sched1'}])
      .mockResolvedValueOnce({scheduleId:'sched1',workflowId:'wf1'})
      .mockResolvedValueOnce({code:'SUCCESS'})
      .mockResolvedValueOnce({
        scheduleId:'sched1',
        aggregationPeriod:'Weekly',
        scheduleEnabled:false
      });
    const service=new AmcService({request} as any);

    await expect(service.createSchedule('PROFILE1',{
      instanceId:'INST1',
      scheduleId:'sched1',
      workflowId:'wf1',
      approved:true
    })).rejects.toThrow(/Runtime owner approval required/);

    const created=await withApprovalGrant(grant('ads_amc_create_schedule'),()=>
      service.createSchedule('PROFILE1',{
        instanceId:'INST1',
        scheduleId:'sched1',
        workflowId:'wf1',
        aggregationPeriod:'Weekly',
        aggregationStartDay:'Tuesday',
        aggregationHourUtc:16,
        scheduleEnabled:true,
        approved:true
      })
    );
    expect(created.verified).toBe(true);
    const createSchedOp=request.mock.calls[0][0];
    expect(createSchedOp.id).toBe('ads.amc.createSchedule');
    expect(createSchedOp.method).toBe('POST');
    expect(createSchedOp.path).toBe('/amc/reporting/INST1/schedules');
    expect(request.mock.calls[0][2].body).toMatchObject({
      scheduleId:'sched1',
      workflowId:'wf1',
      aggregationPeriod:'Weekly',
      aggregationStartDay:'Tuesday',
      aggregationHourUtc:16,
      scheduleEnabled:true
    });

    await service.listSchedules('PROFILE1','INST1');
    expect(request.mock.calls[2][0]).toMatchObject({
      id:'ads.amc.listSchedules',
      method:'GET',
      path:'/amc/reporting/INST1/schedules'
    });

    await service.getSchedule('PROFILE1','INST1','sched1');
    expect(request.mock.calls[3][0]).toMatchObject({
      id:'ads.amc.getSchedule',
      method:'GET',
      path:'/amc/reporting/INST1/schedules/sched1'
    });

    const updated=await withApprovalGrant(grant('ads_amc_update_schedule'),()=>
      service.updateSchedule('PROFILE1',{
        instanceId:'INST1',
        scheduleId:'sched1',
        aggregationPeriod:'Weekly',
        scheduleEnabled:false,
        approved:true
      })
    );
    expect(updated.verified).toBe(true);
    const updateSchedOp=request.mock.calls[4][0];
    expect(updateSchedOp.id).toBe('ads.amc.updateSchedule');
    expect(updateSchedOp.method).toBe('PUT');
    expect(updateSchedOp.path).toBe('/amc/reporting/INST1/schedules/sched1');
    expect(request.mock.calls[4][2].body).toMatchObject({
      aggregationPeriod:'Weekly',
      scheduleEnabled:false
    });
  });

  it('reads audience terms status and audience metadata',async()=>{
    const request=vi.fn()
      .mockResolvedValueOnce({termsAccepted:true})
      .mockResolvedValueOnce({audienceId:'AUD1',audienceName:'Seed'});
    const service=new AmcService({request} as any);

    await service.getTerms('PROFILE1');
    expect(request.mock.calls[0][0]).toMatchObject({
      id:'ads.amc.getTerms',
      method:'GET',
      path:'/amc/audiences/connections/terms'
    });

    await service.getAudienceMetadata('PROFILE1','AUD1');
    expect(request.mock.calls[1][0]).toMatchObject({
      id:'ads.amc.getAudienceMetadata',
      method:'GET',
      path:'/amc/audiences/metadata/AUD1'
    });
  });
});
