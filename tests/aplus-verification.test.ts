import { describe, expect, it, vi } from 'vitest';
import { AplusService } from '../src/domains/aplus.js';
import { withApprovalGrant } from '../src/security/approval.js';

function approved<T>(fn:()=>T):T {
  return withApprovalGrant({
    approvalId:'aplus-test',
    toolName:'test',
    sellerId:'SELLER1',
    scopeId:'ATVPDKIKX0DER',
    marketplaceId:'ATVPDKIKX0DER',
    expiresAt:Math.floor(Date.now()/1000)+60
  },fn);
}

describe('A+ post-write verification',()=>{
  it('verifies created content by contentReferenceKey and document read-back',async()=>{
    const body={
      contentDocument:{
        name:'Brand story',
        contentType:'EMC',
        locale:'en-US',
        contentModuleList:[]
      }
    };

    const request=vi.fn()
      .mockResolvedValueOnce({contentReferenceKey:'KEY1'})
      .mockResolvedValueOnce({
        contentRecord:{
          contentReferenceKey:'KEY1',
          contentDocument:body.contentDocument
        }
      });

    const service=new AplusService({request} as any);
    const result=await approved(()=>service.create(
      'ATVPDKIKX0DER',
      body,
      true
    ));

    expect(result.verified).toBe(true);
    expect(result.verificationStatus).toBe('verified');
  });

  it('marks ASIN relation update pending when requested ASIN is missing',async()=>{
    const request=vi.fn()
      .mockResolvedValueOnce({})
      .mockResolvedValueOnce({
        asinMetadataSet:[{asin:'B000000001'}]
      });

    const service=new AplusService({request} as any);
    const result=await approved(()=>service.setAsins(
      'ATVPDKIKX0DER',
      'KEY1',
      ['B000000001','B000000002'],
      true
    ));

    expect(result.verified).toBe(false);
    expect(result.mismatches?.join(' ')).toContain('B000000002');
  });
});
