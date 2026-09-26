import { describe, expect, it } from 'vitest';
import { ActionRunner } from '../src/core/action-runner.js';
import { MemoryAuditStore } from '../src/core/audit.js';
import { MemoryIdempotencyStore } from '../src/core/idempotency.js';

describe('ActionRunner',()=>{
  it('deduplicates an approved write and records verification',async()=>{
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
    await runner.run(args);
    await runner.run(args);
    expect(calls).toBe(1);
    expect(audit.records.some(r=>r.status==='verified')).toBe(true);
  });
});
