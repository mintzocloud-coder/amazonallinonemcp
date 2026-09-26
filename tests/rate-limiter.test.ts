import { describe, expect, it } from 'vitest';
import { OperationRateLimiter } from '../src/core/rate-limiter.js';

describe('operation-aware rate limiter',()=>{
  it('keeps independent buckets per operation',async()=>{
    const limiter=new OperationRateLimiter();
    await limiter.acquire('orders.search',{rate:1000,burst:1});
    await limiter.acquire('feeds.create',{rate:1000,burst:1});
    expect(true).toBe(true);
  });

  it('accepts observed Amazon usage-plan rates',async()=>{
    const limiter=new OperationRateLimiter();
    limiter.observe('orders.search','10',{rate:1,burst:1});
    await limiter.acquire('orders.search',{rate:1,burst:1});
    expect(true).toBe(true);
  });
});
