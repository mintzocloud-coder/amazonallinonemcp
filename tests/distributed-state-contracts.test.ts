import { describe, expect, it, vi } from 'vitest';
import {
  RedisApprovalReplayStore,
  RedisIdempotencyStore,
  RedisOperationRateLimiter
} from '../src/distributed/redis.js';

describe('distributed Redis safety adapters',()=>{
  it('reserves mutation keys atomically with NX and expiry',async()=>{
    const set=vi.fn()
      .mockResolvedValueOnce('OK')
      .mockResolvedValueOnce(null);
    const client={
      set,
      get:vi.fn(),
      del:vi.fn()
    } as any;
    const store=new RedisIdempotencyStore(client,'test:idem:');
    const record={
      state:'inflight',
      expiresAt:Date.now()+60_000
    };

    await expect(store.reserve('mutation-1',record)).resolves.toBe(true);
    await expect(store.reserve('mutation-1',record)).resolves.toBe(false);

    expect(set.mock.calls[0][2]).toMatchObject({
      NX:true
    });
    expect(set.mock.calls[0][2].PX).toBeGreaterThan(0);
  });

  it('uses Redis NX for one-time approval replay prevention',async()=>{
    const set=vi.fn()
      .mockResolvedValueOnce('OK')
      .mockResolvedValueOnce(null);
    const store=new RedisApprovalReplayStore({set} as any,'test:approval:');
    const exp=Math.floor(Date.now()/1000)+60;

    await expect(store.consume('grant-1',exp)).resolves.toBeUndefined();
    await expect(store.consume('grant-1',exp)).rejects.toThrow(
      /already used/
    );
    expect(set.mock.calls[0][2]).toMatchObject({
      NX:true
    });
  });

  it('uses one shared Redis token bucket per operation',async()=>{
    const evalCommand=vi.fn().mockResolvedValue(0);
    const hSet=vi.fn().mockResolvedValue(1);
    const pExpire=vi.fn().mockResolvedValue(true);
    const limiter=new RedisOperationRateLimiter(
      {
        eval:evalCommand,
        hSet,
        pExpire
      } as any,
      'test:rate:'
    );

    await limiter.acquire('SELLER1','orders.search',{rate:1,burst:2});
    await limiter.observe('SELLER1','orders.search','3.5',{rate:1,burst:2});

    expect(evalCommand).toHaveBeenCalledTimes(1);
    expect(hSet).toHaveBeenCalledWith(
      expect.stringContaining('test:rate:'),
      expect.objectContaining({
        rate:'3.5',
        burst:'4'
      })
    );
    expect(pExpire).toHaveBeenCalledTimes(1);
  });
});
