import type { Job, JobStore } from './job-store.js';
import { assertExecutionAllowed } from '../core/policy.js';
import type { DataKioskService } from '../domains/data-kiosk.js';
import type { ListingsFeedService } from '../domains/feeds.js';

type RecordLike=Record<string,unknown>;

function asRecord(value:unknown):RecordLike {
  return value&&typeof value==='object' ? value as RecordLike : {};
}

function stringField(value:unknown,...keys:string[]):string|undefined {
  const record=asRecord(value);
  for(const key of keys){
    const v=record[key];
    if(typeof v==='string')return v;
  }
  return undefined;
}

export class AmazonAsyncJobsService {
  constructor(
    private readonly jobs:JobStore,
    private readonly sellerId:string,
    private readonly dataKiosk:DataKioskService,
    private readonly feeds:ListingsFeedService
  ) {}

  async startDataKioskQuery(
    marketplaceId:string,
    query:string,
    approved=false
  ):Promise<{jobId:string;queryId:string;remote:unknown}> {
    // Gate FIRST — mirroring ReportsService.start: an unapproved call must be
    // rejected before any job-store write (or remote side effect) happens.
    assertExecutionAllowed({risk:'reversible-write',approved});

    const job=await this.jobs.create(
      'data-kiosk-query',
      {marketplaceId,query},
      this.sellerId
    );
    try{
      const remote=await this.dataKiosk.create(marketplaceId,query,approved);
      const queryId=
        stringField(remote,'queryId') ??
        stringField(asRecord(remote).payload,'queryId');
      if(!queryId)throw new Error('Data Kiosk createQuery returned no queryId');

      await this.jobs.update(job.id,{
        status:'running',
        result:{marketplaceId,queryId,remote}
      },this.sellerId);

      return {jobId:job.id,queryId,remote};
    }catch(error){
      await this.jobs.update(job.id,{
        status:'failed',
        error:error instanceof Error?error.message:String(error)
      },this.sellerId);
      throw error;
    }
  }

  async refreshDataKioskJob(jobId:string):Promise<Job|undefined> {
    const job=await this.jobs.get(jobId,this.sellerId);
    if(!job)return undefined;
    if(job.kind!=='data-kiosk-query')throw new Error('Job is not a Data Kiosk job');

    const result=asRecord(job.result);
    const marketplaceId=stringField(result,'marketplaceId');
    const queryId=stringField(result,'queryId');
    if(!marketplaceId||!queryId)throw new Error('Data Kiosk job is missing marketplaceId/queryId');

    const remote=await this.dataKiosk.get(marketplaceId,queryId);
    const payload=asRecord(asRecord(remote).payload);
    const status=
      stringField(remote,'processingStatus','status') ??
      stringField(payload,'processingStatus','status');
    const documentId=
      stringField(remote,'dataDocumentId','documentId') ??
      stringField(payload,'dataDocumentId','documentId');

    const normalized=status?.toUpperCase();
    const succeeded=
      normalized==='DONE' ||
      normalized==='COMPLETED' ||
      normalized==='SUCCEEDED';
    const failed=
      normalized==='CANCELLED' ||
      normalized==='FATAL' ||
      normalized==='FAILED';

    await this.jobs.update(job.id,{
      status:succeeded?'succeeded':failed?'failed':'running',
      result:{marketplaceId,queryId,status,documentId,remote},
      error:failed?`Data Kiosk query ended with ${status}`:undefined
    },this.sellerId);

    return this.jobs.get(job.id,this.sellerId);
  }

  async startJsonListingsFeed(
    marketplaceId:string,
    document:unknown,
    approved=false
  ):Promise<{jobId:string;feedId:string}> {
    // Gate FIRST — same as startDataKioskQuery above: no approval, no job.
    assertExecutionAllowed({risk:'reversible-write',approved});

    const job=await this.jobs.create(
      'json-listings-feed',
      {marketplaceId},
      this.sellerId
    );
    try{
      const created=await this.feeds.submitJsonListingsFeed(
        marketplaceId,
        document,
        approved
      );
      const feedId=created.feedId;
      await this.jobs.update(job.id,{
        status:'running',
        result:{marketplaceId,feedId}
      },this.sellerId);
      return {jobId:job.id,feedId};
    }catch(error){
      await this.jobs.update(job.id,{
        status:'failed',
        error:error instanceof Error?error.message:String(error)
      },this.sellerId);
      throw error;
    }
  }

  async refreshFeedJob(jobId:string):Promise<Job|undefined> {
    const job=await this.jobs.get(jobId,this.sellerId);
    if(!job)return undefined;
    if(job.kind!=='json-listings-feed')throw new Error('Job is not a JSON Listings Feed job');

    const result=asRecord(job.result);
    const marketplaceId=stringField(result,'marketplaceId');
    const feedId=stringField(result,'feedId');
    if(!marketplaceId||!feedId)throw new Error('Feed job is missing marketplaceId/feedId');

    const remote=await this.feeds.getFeed(marketplaceId,feedId);
    const record=asRecord(remote);
    const processingStatus=
      stringField(record,'processingStatus') ??
      stringField(asRecord(record.payload),'processingStatus');
    const resultFeedDocumentId=
      stringField(record,'resultFeedDocumentId') ??
      stringField(asRecord(record.payload),'resultFeedDocumentId');

    const normalized=processingStatus?.toUpperCase();
    const succeeded=normalized==='DONE';
    const failed=normalized==='FATAL'||normalized==='CANCELLED';

    let document:unknown;
    if(succeeded&&resultFeedDocumentId){
      document=await this.feeds.getFeedDocument(
        marketplaceId,
        resultFeedDocumentId
      );
    }

    await this.jobs.update(job.id,{
      status:succeeded?'succeeded':failed?'failed':'running',
      result:{
        marketplaceId,
        feedId,
        processingStatus,
        resultFeedDocumentId,
        remote,
        document
      },
      error:failed?`Feed ended with ${processingStatus}`:undefined
    },this.sellerId);

    return this.jobs.get(job.id,this.sellerId);
  }

  get(jobId:string) {
    return this.jobs.get(jobId,this.sellerId);
  }
}
