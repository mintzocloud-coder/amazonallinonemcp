import { afterEach, describe, expect, it, vi } from 'vitest';
import { UploadsService } from '../src/domains/uploads.js';

afterEach(()=>vi.unstubAllGlobals());

describe('UploadsService',()=>{
  it('handles the official payload wrapper and preserves Amazon-signed upload headers',async()=>{
    const request=vi.fn().mockResolvedValue({
      payload:{
        uploadDestinationId:'DEST1',
        url:'https://upload.example.test/object',
        headers:{
          'Content-MD5':'signed-md5',
          'x-amz-server-side-encryption':'aws:kms'
        }
      }
    });
    const uploadFetch=vi.fn().mockResolvedValue(new Response('',{status:200}));
    vi.stubGlobal('fetch',uploadFetch);

    const service=new UploadsService({request} as any);
    const result=await service.createAndUpload('ATVPDKIKX0DER',{
      resource:'/messaging/v1/orders/ORDER1/messages/legalDisclosure',
      content:Buffer.from('hello'),
      contentType:'text/plain'
    });

    expect(result).toEqual({uploadDestinationId:'DEST1'});
    expect(request).toHaveBeenCalledTimes(1);
    expect(uploadFetch).toHaveBeenCalledTimes(1);

    const [,init]=uploadFetch.mock.calls[0];
    expect(init.headers).toMatchObject({
      'Content-MD5':'signed-md5',
      'x-amz-server-side-encryption':'aws:kms',
      'content-type':'text/plain'
    });
  });
});
