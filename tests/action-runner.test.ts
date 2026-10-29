import { describe, expect, it } from 'vitest';
import { ActionRunner } from '../src/core/action-runner.js';
import { MemoryAuditStore } from '../src/core/audit.js';
import { MemoryIdempotencyStore } from '../src/core/idempotency.js';
import { withApprovalGrant } from '../src/security/approval.js';

describe('ActionRunner',()=>{
  it('deduplicates a runtime-approved write and records verification',async()=>{
    const audit=new MemoryAuditStore();
    const runner=new ActionRunner(audit,new MemoryIdempotencyStore());
    let calls=0;
    const args={
      operation:{
        id:'test.write',method:'POST' as const,path:'/x',risk:'reversible-write' as const,
        defaultRatePerSecond:1,defaultBurst:1
      },
      sellerId:'S1',
      marketplaceId:'M1',
      request:{x:1},
      approved:true,
      idempotencyKey:'same',
      execute:async()=>{calls++;return {ok:true};},
      verify:async()=>true
    };

    const grant={
      approvalId:'test-approval',
      toolName:'test_write',
      sellerId:'S1',
      marketplaceId:'M1',
      expiresAt:Math.floor(Date.now()/1000)+60
    };

    await withApprovalGrant(grant,async()=>{
      await runner.run(args);
      await runner.run(args);
    });

    expect(calls).toBe(1);
    expect(audit.records.some(r=>r.status==='verified')).toBe(true);
  });

  it('does not claim verified status for a write with no postcondition verifier',async()=>{
    const audit=new MemoryAuditStore();
    const runner=new ActionRunner(audit,new MemoryIdempotencyStore());
    const result=await withApprovalGrant({
      approvalId:'test-unverified',
      toolName:'test_write',
      sellerId:'S1',
      scopeId:'M1',
      expiresAt:Math.floor(Date.now()/1000)+60
    },()=>runner.run({
      operation:{
        id:'test.write',method:'POST',path:'/x',risk:'reversible-write',
        defaultRatePerSecond:1,defaultBurst:1
      },
      sellerId:'S1',
      marketplaceId:'M1',
      request:{x:1},
      execute:async()=>({accepted:true})
    }));
    expect(result).toEqual({accepted:true});
    expect(audit.records.map(record=>record.status)).toEqual(['planned','executed']);
  });

  it('records failed, not verified, when postcondition verification fails',async()=>{
    const audit=new MemoryAuditStore();
    const runner=new ActionRunner(audit,new MemoryIdempotencyStore());
    await expect(withApprovalGrant({
      approvalId:'test-failed',
      toolName:'test_write',
      sellerId:'S1',
      scopeId:'M1',
      expiresAt:Math.floor(Date.now()/1000)+60
    },()=>runner.run({
      operation:{
        id:'test.write',method:'POST',path:'/x',risk:'reversible-write',
        defaultRatePerSecond:1,defaultBurst:1
      },
      sellerId:'S1',
      marketplaceId:'M1',
      request:{x:1},
      execute:async()=>({accepted:true}),
      verify:async()=>false
    }))).rejects.toThrow(/Postcondition verification failed/);
    expect(audit.records.map(record=>record.status)).toEqual(['planned','executed','failed']);
  });
});
