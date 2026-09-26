import type { AmazonClient } from '../core/amazon-client.js';
import type { OperationDescriptor } from '../core/types.js';
import { assertExecutionAllowed } from '../core/policy.js';
import { verificationEvidence } from '../core/verification.js';

const BASE='/feeds/2021-06-30';
export const CREATE_DOC:OperationDescriptor={id:'feeds.createFeedDocument',method:'POST',path:`${BASE}/documents`,risk:'reversible-write',defaultRatePerSecond:0.0222,defaultBurst:10};
export const CREATE_FEED:OperationDescriptor={id:'feeds.createFeed',method:'POST',path:`${BASE}/feeds`,risk:'high-risk-write',defaultRatePerSecond:0.0222,defaultBurst:10};
export const LIST:OperationDescriptor={id:'feeds.getFeeds',method:'GET',path:`${BASE}/feeds`,risk:'read',defaultRatePerSecond:0.0222,defaultBurst:10};
export const GET:OperationDescriptor={id:'feeds.getFeed',method:'GET',path:`${BASE}/feeds/{feedId}`,risk:'read',defaultRatePerSecond:2,defaultBurst:15};
export const CANCEL:OperationDescriptor={id:'feeds.cancelFeed',method:'DELETE',path:`${BASE}/feeds/{feedId}`,risk:'reversible-write',defaultRatePerSecond:2,defaultBurst:15};
export const DOC:OperationDescriptor={id:'feeds.getFeedDocument',method:'GET',path:`${BASE}/documents/{documentId}`,risk:'read',defaultRatePerSecond:0.0222,defaultBurst:15};

export class ListingsFeedService {
  constructor(private readonly client:AmazonClient) {}

  list(marketplaceId:string,input:{
    feedTypes?:string[];marketplaceIds?:string[];pageSize?:number;processingStatuses?:string[];
    createdSince?:string;createdUntil?:string;nextToken?:string;
  }={}) {
    return this.client.request(LIST,marketplaceId,{query:{
      feedTypes:input.feedTypes?.join(','),
      marketplaceIds:(input.marketplaceIds??[marketplaceId]).join(','),
      pageSize:input.pageSize,
      processingStatuses:input.processingStatuses?.join(','),
      createdSince:input.createdSince,
      createdUntil:input.createdUntil,
      nextToken:input.nextToken
    }});
  }

  async submitJsonListingsFeed(marketplaceId:string,document:unknown,approved=false) {
    assertExecutionAllowed({risk:'high-risk-write',approved});
    const created=await this.client.request<{feedDocumentId:string;url:string}>(CREATE_DOC,marketplaceId,{
      body:{contentType:'application/json; charset=UTF-8'}
    });
    const upload=await fetch(created.url,{
      method:'PUT',
      headers:{'content-type':'application/json; charset=UTF-8'},
      body:JSON.stringify(document)
    });
    if(!upload.ok)throw new Error(`Feed document upload failed: ${upload.status}`);
    const submitted=await this.client.request<{feedId:string}>(
      CREATE_FEED,
      marketplaceId,
      {
        body:{
          feedType:'JSON_LISTINGS_FEED',
          marketplaceIds:[marketplaceId],
          inputFeedDocumentId:created.feedDocumentId
        }
      }
    );

    if(!submitted.feedId){
      throw new Error(
        'createFeed returned no feedId'
      );
    }

    return {
      feedId:submitted.feedId,
      feedDocumentId:created.feedDocumentId,
      verified:false,
      verificationStatus:'pending' as const,
      readBack:submitted,
      mismatches:[
        'JSON_LISTINGS_FEED was accepted by Amazon and requires asynchronous feed-status/result-document verification'
      ]
    };
  }

  getFeed(marketplaceId:string,feedId:string) {
    return this.client.request({...GET,path:GET.path.replace('{feedId}',encodeURIComponent(feedId))},marketplaceId);
  }

  async cancel(
    marketplaceId:string,
    feedId:string,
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
          '{feedId}',
          encodeURIComponent(feedId)
        )
      },
      marketplaceId
    );

    const readBack=await this.getFeed(
      marketplaceId,
      feedId
    ) as {
      feedId?:string;
      processingStatus?:string;
    };

    const mismatches:string[]=[];

    if(readBack.feedId!==feedId){
      mismatches.push(
        '$.feedId: expected '+
        JSON.stringify(feedId)+
        ', got '+
        JSON.stringify(readBack.feedId)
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

  getFeedDocument(marketplaceId:string,documentId:string) {
    return this.client.request({...DOC,path:DOC.path.replace('{documentId}',encodeURIComponent(documentId))},marketplaceId);
  }

  async createFeedDocument(marketplaceId:string,input:{
    contentType:string;
  },approved=false) {
    assertExecutionAllowed({risk:'reversible-write',approved});
    return this.client.request<{feedDocumentId:string;url:string}>(CREATE_DOC,marketplaceId,{
      body:{contentType:input.contentType}
    });
  }

  async createFeed(marketplaceId:string,input:{
    feedType:string;marketplaceIds?:string[];inputFeedDocumentId:string;feedOptions?:Record<string,string>;
  },approved=false) {
    assertExecutionAllowed({risk:'high-risk-write',approved});
    const submitted=await this.client.request<{feedId:string}>(CREATE_FEED,marketplaceId,{
      body:{
        feedType:input.feedType,
        marketplaceIds:input.marketplaceIds??[marketplaceId],
        inputFeedDocumentId:input.inputFeedDocumentId,
        feedOptions:input.feedOptions
      }
    });
    if(!submitted.feedId){
      throw new Error('createFeed returned no feedId');
    }
    return {
      feedId:submitted.feedId,
      verified:false,
      verificationStatus:'pending' as const,
      readBack:submitted,
      mismatches:[
        `${input.feedType} was accepted by Amazon and requires asynchronous feed-status/result-document verification`
      ]
    };
  }
}
