import { createHash } from 'node:crypto';
import type { AmazonClient } from '../core/amazon-client.js';
import type { OperationDescriptor } from '../core/types.js';
import { assertExecutionAllowed } from '../core/policy.js';

export const CREATE:OperationDescriptor={
  id:'uploads.createUploadDestinationForResource.2020-11-01',
  method:'POST',
  path:'/uploads/2020-11-01/uploadDestinations/{resource}',
  risk:'reversible-write',
  defaultRatePerSecond:10,
  defaultBurst:10
};

export interface UploadedResource {
  uploadDestinationId:string;
}

interface UploadDestination {
  uploadDestinationId?:string;
  url?:string;
  headers?:Record<string,string>;
}

interface UploadDestinationResponse {
  payload?:UploadDestination;
  uploadDestinationId?:string;
  url?:string;
  headers?:Record<string,string>;
}

export class UploadsService {
  constructor(private readonly client:AmazonClient) {}

  async createAndUpload(
    marketplaceId:string,
    input:{
      resource:string;
      content:Uint8Array|string;
      contentType:string;
    }
  ):Promise<UploadedResource> {
    const bytes=
      typeof input.content==='string'
        ? Buffer.from(input.content)
        : Buffer.from(input.content);

    const contentMD5=createHash('md5').update(bytes).digest('base64');

    // Uploads API uses a greedy path parameter. Preserve path separators and
    // percent-encode each individual segment.
    const resource=input.resource
      .replace(/^\/+/, '')
      .split('/')
      .map(segment=>encodeURIComponent(segment))
      .join('/');

    const path=CREATE.path.replace('{resource}',resource);

    const response=await this.client.request<UploadDestinationResponse>(
      {...CREATE,path},
      marketplaceId,
      {
        query:{
          marketplaceIds:marketplaceId,
          contentMD5,
          contentType:input.contentType
        }
      }
    );

    const destination=response.payload ?? response;
    if(
      !destination.uploadDestinationId ||
      !destination.url
    ){
      throw new Error(
        'Uploads API response did not contain uploadDestinationId and url'
      );
    }

    // Amazon returns signed headers such as Content-MD5 and server-side
    // encryption. Preserve them exactly; add content-type only when absent.
    const headers:Record<string,string>={
      ...(destination.headers ?? {})
    };
    const hasContentType=Object.keys(headers).some(
      key=>key.toLowerCase()==='content-type'
    );
    if(!hasContentType){
      headers['content-type']=input.contentType;
    }

    const upload=await fetch(destination.url,{
      method:'PUT',
      headers,
      body:bytes
    });

    if(!upload.ok){
      throw new Error(
        `Upload destination PUT failed: ${upload.status}`
      );
    }

    return {
      uploadDestinationId:destination.uploadDestinationId
    };
  }

  /**
   * Approval-gated wrapper around createAndUpload that accepts the file as a
   * base64-encoded string, ready for tool input.
   */
  async uploadFile(
    marketplaceId:string,
    input:{
      resource:string;
      contentType:string;
      fileBytesBase64:string;
    },
    approved=false
  ):Promise<UploadedResource> {
    assertExecutionAllowed({
      risk:'reversible-write',
      approved
    });

    return this.createAndUpload(
      marketplaceId,
      {
        resource:input.resource,
        content:Buffer.from(
          input.fileBytesBase64,
          'base64'
        ),
        contentType:input.contentType
      }
    );
  }
}
