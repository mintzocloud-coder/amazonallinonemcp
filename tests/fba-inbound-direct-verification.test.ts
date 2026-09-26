import { describe, expect, it, vi } from 'vitest';
import { FbaInboundV2024 } from '../src/domains/fba-inbound-v2024.js';
import { withApprovalGrant } from '../src/security/approval.js';

function approved<T>(fn:()=>T):T {
  return withApprovalGrant({
    approvalId:'fba-test',
    toolName:'fba_test',
    sellerId:'SELLER1',
    scopeId:'ATVPDKIKX0DER',
    marketplaceId:'ATVPDKIKX0DER',
    expiresAt:Math.floor(Date.now()/1000)+60
  },fn);
}

describe('FBA Inbound direct write verification',()=>{
  it('verifies plan rename by authoritative GET',async()=>{
    const request=vi.fn()
      .mockResolvedValueOnce(undefined)
      .mockResolvedValueOnce({
        inboundPlanId:'PLAN1',
        name:'Renamed'
      });

    const service=new FbaInboundV2024({request} as any);
    const result=await approved(()=>service.updatePlanName(
      'ATVPDKIKX0DER',
      'PLAN1',
      'Renamed',
      true
    ));

    expect(result.verified).toBe(true);
  });

  it('verifies packing information through async operation status',async()=>{
    const request=vi.fn()
      .mockResolvedValueOnce({operationId:'OP1'})
      .mockResolvedValueOnce({
        operation:'setPackingInformation',
        operationId:'OP1',
        operationStatus:'SUCCESS'
      });

    const service=new FbaInboundV2024({request} as any);
    const result=await approved(()=>service.setPackingInformation(
      'ATVPDKIKX0DER',
      'PLAN1',
      {packageGroupings:[{boxes:[]}]},
      true
    ));

    expect(result.verified).toBe(true);
    expect(result.verificationStatus).toBe('verified');
  });
});
