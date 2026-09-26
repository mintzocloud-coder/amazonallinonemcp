import type { AmazonClient } from '../core/amazon-client.js';
import type { OperationDescriptor } from '../core/types.js';
import type { JobStore } from '../jobs/job-store.js';
import { assertExecutionAllowed } from '../core/policy.js';
import { verificationEvidence } from '../core/verification.js';

const BASE='/reports/2021-06-30';
export const CREATE:OperationDescriptor={id:'reports.createReport',method:'POST',path:`${BASE}/reports`,risk:'reversible-write',defaultRatePerSecond:0.0167,defaultBurst:15};
export const LIST:OperationDescriptor={id:'reports.getReports',method:'GET',path:`${BASE}/reports`,risk:'read',defaultRatePerSecond:0.0222,defaultBurst:10};
export const GET:OperationDescriptor={id:'reports.getReport',method:'GET',path:`${BASE}/reports/{reportId}`,risk:'read',defaultRatePerSecond:2,defaultBurst:15};
export const CANCEL:OperationDescriptor={id:'reports.cancelReport',method:'DELETE',path:`${BASE}/reports/{reportId}`,risk:'reversible-write',defaultRatePerSecond:0.0222,defaultBurst:10};
export const DOC:OperationDescriptor={id:'reports.getReportDocument',method:'GET',path:`${BASE}/documents/{documentId}`,risk:'read',defaultRatePerSecond:0.0222,defaultBurst:15};
export const SCHEDULES:OperationDescriptor={id:'reports.getReportSchedules',method:'GET',path:`${BASE}/schedules`,risk:'read',defaultRatePerSecond:0.0222,defaultBurst:10};
export const CREATE_SCHEDULE:OperationDescriptor={id:'reports.createReportSchedule',method:'POST',path:`${BASE}/schedules`,risk:'reversible-write',defaultRatePerSecond:0.0222,defaultBurst:10};
export const GET_SCHEDULE:OperationDescriptor={id:'reports.getReportSchedule',method:'GET',path:`${BASE}/schedules/{reportScheduleId}`,risk:'read',defaultRatePerSecond:0.0222,defaultBurst:10};
export const CANCEL_SCHEDULE:OperationDescriptor={id:'reports.cancelReportSchedule',method:'DELETE',path:`${BASE}/schedules/{reportScheduleId}`,risk:'reversible-write',defaultRatePerSecond:0.0222,defaultBurst:10};

export class ReportsService {
  constructor(private readonly client:AmazonClient,private readonly jobs:JobStore,private readonly sellerId:string) {}

  list(marketplaceId:string,input:{
    reportTypes:string[];processingStatuses?:string[];marketplaceIds?:string[];
    pageSize?:number;createdSince?:string;createdUntil?:string;nextToken?:string;
  }) {
    return this.client.request(LIST,marketplaceId,{query:{
      reportTypes:input.reportTypes.join(','),
      processingStatuses:input.processingStatuses?.join(','),
      marketplaceIds:(input.marketplaceIds??[marketplaceId]).join(','),
      pageSize:input.pageSize,
      createdSince:input.createdSince,
      createdUntil:input.createdUntil,
      nextToken:input.nextToken
    }});
  }

  async start(marketplaceId:string,input:{
    reportType:string;dataStartTime?:string;dataEndTime?:string;reportOptions?:Record<string,string>;
  },approved=false) {
    assertExecutionAllowed({
      risk:'reversible-write',
      approved
    });

    const job=await this.jobs.create('amazon-report',input,this.sellerId);
    try{
      const created=await this.client.request<{reportId:string}>(CREATE,marketplaceId,{body:{
        reportType:input.reportType,
        marketplaceIds:[marketplaceId],
        dataStartTime:input.dataStartTime,
        dataEndTime:input.dataEndTime,
        reportOptions:input.reportOptions
      }});
      await this.jobs.update(job.id,{status:'running',result:{reportId:created.reportId}},this.sellerId);
      return {jobId:job.id,reportId:created.reportId};
    }catch(e){
      await this.jobs.update(job.id,{status:'failed',error:e instanceof Error?e.message:String(e)},this.sellerId);
      throw e;
    }
  }

  job(jobId:string) {
    return this.jobs.get(jobId,this.sellerId);
  }

  status(marketplaceId:string,reportId:string) {
    return this.client.request({...GET,path:GET.path.replace('{reportId}',encodeURIComponent(reportId))},marketplaceId);
  }

  async cancel(
    marketplaceId:string,
    reportId:string,
    approved=false
  ) {
    assertExecutionAllowed({
      risk:'reversible-write',
      approved
    });

    const result=await this.client.request(
      {
        ...CANCEL,
        path:CANCEL.path.replace(
          '{reportId}',
          encodeURIComponent(reportId)
        )
      },
      marketplaceId
    );

    const readBack=await this.status(
      marketplaceId,
      reportId
    ) as {
      reportId?:string;
      processingStatus?:string;
    };

    const mismatches:string[]=[];

    if(readBack.reportId!==reportId){
      mismatches.push(
        '$.reportId: expected '+
        JSON.stringify(reportId)+
        ', got '+
        JSON.stringify(readBack.reportId)
      );
    }

    if(readBack.processingStatus!=='CANCELLED'){
      mismatches.push(
        '$.processingStatus: expected "CANCELLED", got '+
        JSON.stringify(readBack.processingStatus)
      );
    }

    return {
      result,
      ...verificationEvidence(
        readBack,
        mismatches
      )
    };
  }

  document(marketplaceId:string,documentId:string) {
    return this.client.request({...DOC,path:DOC.path.replace('{documentId}',encodeURIComponent(documentId))},marketplaceId);
  }

  listSchedules(marketplaceId:string,input:{
    reportTypes?:string[];nextToken?:string;pageSize?:number;
  }={}) {
    return this.client.request(SCHEDULES,marketplaceId,{query:{
      reportTypes:input.reportTypes?.join(','),
      nextToken:input.nextToken,
      pageSize:input.pageSize
    }});
  }

  async createSchedule(marketplaceId:string,input:{
    reportType:string;marketplaceIds?:string[];period:string;nextReportCreationTime?:string;
  },approved=false) {
    assertExecutionAllowed({risk:'reversible-write',approved});
    return this.client.request(CREATE_SCHEDULE,marketplaceId,{body:{
      reportType:input.reportType,
      marketplaceIds:input.marketplaceIds??[marketplaceId],
      period:input.period,
      nextReportCreationTime:input.nextReportCreationTime
    }});
  }

  getSchedule(marketplaceId:string,reportScheduleId:string) {
    return this.client.request({...GET_SCHEDULE,path:GET_SCHEDULE.path.replace('{reportScheduleId}',encodeURIComponent(reportScheduleId))},marketplaceId);
  }

  cancelSchedule(marketplaceId:string,reportScheduleId:string,approved=false) {
    assertExecutionAllowed({risk:'reversible-write',approved});
    return this.client.request({...CANCEL_SCHEDULE,path:CANCEL_SCHEDULE.path.replace('{reportScheduleId}',encodeURIComponent(reportScheduleId))},marketplaceId);
  }
}
