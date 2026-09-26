import { describe, expect, it } from 'vitest';
import { OperationRateLimiter } from '../src/core/rate-limiter.js';

describe('operation-aware rate limiter',()=>{
  it('keeps independent buckets per operation for one seller',async()=>{
    const limiter=new OperationRateLimiter();
    await limiter.acquire(
      'SELLER1',
      'orders.search',
      {rate:1000,burst:1}
    );
    await limiter.acquire(
      'SELLER1',
      'feeds.create',
      {rate:1000,burst:1}
    );

    expect(limiter.bucketCount()).toBe(2);
  });

  it('isolates the same Amazon operation across sellers',async()=>{
    const limiter=new OperationRateLimiter();
    await limiter.acquire(
      'SELLER1',
      'orders.search',
      {rate:1000,burst:1}
    );
    await limiter.acquire(
      'SELLER2',
      'orders.search',
      {rate:1000,burst:1}
    );

    expect(limiter.bucketCount()).toBe(2);
  });

  it('accepts observed Amazon usage-plan rates per seller',async()=>{
    const limiter=new OperationRateLimiter();
    limiter.observe(
      'SELLER1',
      'orders.search',
      '10',
      {rate:1,burst:1}
    );
    await limiter.acquire(
      'SELLER1',
      'orders.search',
      {rate:1,burst:1}
    );

    expect(limiter.bucketCount()).toBe(1);
  });
});
