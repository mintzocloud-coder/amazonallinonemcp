import type { AmazonClient } from '../core/amazon-client.js';
import type { OperationDescriptor } from '../core/types.js';
import type { JobStore } from '../jobs/job-store.js';
import { assertExecutionAllowed } from '../core/policy.js';

const CREATE:OperationDescriptor={id:'reports.createReport',method:'POST',path:'/reports/2021-06-30/reports',risk:'reversible-write',defaultRatePerSecond:0.0167,defaultBurst:15};
const GET:OperationDescriptor={id:'reports.getReport',method:'GET',path:'/reports/2021-06-30/reports/{reportId}',risk:'read',defaultRatePerSecond:2,defaultBurst:15};
const DOC:OperationDescriptor={id:'reports.getReportDocument',method:'GET',path:'/reports/2021-06-30/documents/{documentId}',risk:'read',defaultRatePerSecond:0.0222,defaultBurst:15};

export class ReportsService {
  constructor(private readonly client:AmazonClient,private readonly jobs:JobStore) {}
  async start(marketplaceId:string,input:{reportType:string;dataStartTime?:string;dataEndTime?:string;reportOptions?:Record<string,string>}) {
    assertExecutionAllowed({risk:'reversible-write',approved:true});
    const job=await this.jobs.create('amazon-report',input);
    try {
      const created=await this.client.request<{reportId:string}>(CREATE,marketplaceId,{body:{
        reportType:input.reportType,
        marketplaceIds:[marketplaceId],
        dataStartTime:input.dataStartTime,
        dataEndTime:input.dataEndTime,
        reportOptions:input.reportOptions
      }});
      await this.jobs.update(job.id,{status:'running',result:{reportId:created.reportId}});
      return {jobId:job.id,reportId:created.reportId};
    } catch(e) {
      await this.jobs.update(job.id,{status:'failed',error:e instanceof Error?e.message:String(e)});
      throw e;
    }
  }
  status(marketplaceId:string,reportId:string) {
    return this.client.request({...GET,path:GET.path.replace('{reportId}',encodeURIComponent(reportId))},marketplaceId);
  }
  document(marketplaceId:string,documentId:string) {
    return this.client.request({...DOC,path:DOC.path.replace('{documentId}',encodeURIComponent(documentId))},marketplaceId);
  }
}
