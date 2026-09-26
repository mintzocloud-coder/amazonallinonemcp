import { createHash } from 'node:crypto';
import type { AmazonClient } from '../core/amazon-client.js';
import type { OperationDescriptor } from '../core/types.js';

const CREATE:OperationDescriptor={
  id:'uploads.createUploadDestinationForResource.2020-11-01',
  method:'POST',
  path:'/uploads/2020-11-01/uploadDestinations/{resource}',
  risk:'reversible-write',
  defaultRatePerSecond:10,
  defaultBurst:10
};

export class UploadsService {
  constructor(private readonly client:AmazonClient) {}
  async createAndUpload(marketplaceId:string,input:{
    resource:string;
    content:Uint8Array|string;
    contentType:string;
  }) {
    const bytes=typeof input.content==='string'?Buffer.from(input.content):Buffer.from(input.content);
    const contentMD5=createHash('md5').update(bytes).digest('base64');
    const path=CREATE.path.replace('{resource}',input.resource.replace(/^\//,'').split('/').map(encodeURIComponent).join('/'));
    const destination=await this.client.request<{url:string;headers?:Record<string,string>;uploadDestinationId:string}>(
      {...CREATE,path},
      marketplaceId,
      {query:{marketplaceIds:marketplaceId,contentMD5,contentType:input.contentType}}
    );
    const headers:Record<string,string>={...destination.headers,'content-type':input.contentType};
    const upload=await fetch(destination.url,{method:'PUT',headers,body:bytes});
    if(!upload.ok) throw new Error(`Upload destination PUT failed: ${upload.status}`);
    return {uploadDestinationId:destination.uploadDestinationId};
  }
}
