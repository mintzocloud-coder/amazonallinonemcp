import { describe, expect, it, vi } from 'vitest';
import { FbaInboundV2024 } from '../src/domains/fba-inbound-v2024.js';
import { withApprovalGrant } from '../src/security/approval.js';

function approved<T>(fn:()=>T):T {
  return withApprovalGrant({
    approvalId:'fba-inbound-test',
    toolName:'test',
    sellerId:'SELLER1',
    scopeId:'ATVPDKIKX0DER',
    marketplaceId:'ATVPDKIKX0DER',
    expiresAt:Math.floor(Date.now()/1000)+60
  },fn);
}

describe('FBA Inbound async operation evidence',()=>{
  it('returns verified when async operation already reached SUCCESS',async()=>{
    const request=vi.fn()
      .mockResolvedValueOnce({operationId:'OP1'})
      .mockResolvedValueOnce({
        operation:'generatePackingOptions',
        operationId:'OP1',
        operationStatus:'SUCCESS',
        operationProblems:[]
      });

    const service=new FbaInboundV2024({request} as any);
    const result=await service.generatePackingOptions(
      'ATVPDKIKX0DER',
      'PLAN1'
    );

    expect(result.verified).toBe(true);
    expect(result.verificationStatus).toBe('verified');

    const firstInit=request.mock.calls[0][2];
    expect(firstInit.body).toBeUndefined();
  });

  it('returns pending while async confirmation is IN_PROGRESS and sends no body',async()=>{
    const request=vi.fn()
      .mockResolvedValueOnce({operationId:'OP2'})
      .mockResolvedValueOnce({
        operation:'confirmPackingOption',
        operationId:'OP2',
        operationStatus:'IN_PROGRESS',
        operationProblems:[]
      });

    const service=new FbaInboundV2024({request} as any);
    const result=await approved(()=>service.confirmPackingOption(
      'ATVPDKIKX0DER',
      'PLAN1',
      'PACK1',
      true
    ));

    expect(result.verified).toBe(false);
    expect(result.verificationStatus).toBe('pending');

    const firstInit=request.mock.calls[0][2];
    expect(firstInit.body).toBeUndefined();
  });

  it('throws when Amazon reports FAILED async operation',async()=>{
    const request=vi.fn()
      .mockResolvedValueOnce({operationId:'OP3'})
      .mockResolvedValueOnce({
        operation:'confirmPlacementOption',
        operationId:'OP3',
        operationStatus:'FAILED',
        operationProblems:[
          {
            code:'INVALID_OPTION',
            message:'Option cannot be confirmed',
            severity:'ERROR'
          }
        ]
      });

    const service=new FbaInboundV2024({request} as any);

    await expect(approved(()=>service.confirmPlacementOption(
      'ATVPDKIKX0DER',
      'PLAN1',
      'PLACE1',
      true
    ))).rejects.toThrow(/async operation failed/);
  });
});
