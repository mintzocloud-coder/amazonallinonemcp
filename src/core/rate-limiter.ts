export interface Limit { rate: number; burst: number; }

export interface RateLimiter {
  acquire(operationId:string,fallback:Limit):Promise<void>;
  observe(
    operationId:string,
    header:string|null,
    fallback:Limit
  ):void|Promise<void>;
}

class Bucket {
  private tokens: number;
  private last = Date.now();
  constructor(private limit: Limit) { this.tokens = limit.burst; }
  update(limit: Limit) {
    this.refill();
    this.limit = limit;
    this.tokens = Math.min(this.tokens, limit.burst);
  }
  private refill() {
    const now = Date.now();
    this.tokens = Math.min(this.limit.burst, this.tokens + ((now - this.last) / 1000) * this.limit.rate);
    this.last = now;
  }
  async acquire() {
    for (;;) {
      this.refill();
      if (this.tokens >= 1) { this.tokens -= 1; return; }
      const ms = Math.max(5, Math.ceil(((1 - this.tokens) / this.limit.rate) * 1000));
      await new Promise(r => setTimeout(r, ms));
    }
  }
}

export class OperationRateLimiter implements RateLimiter {
  private readonly buckets = new Map<string, Bucket>();

  async acquire(operationId: string, fallback: Limit): Promise<void> {
    let bucket = this.buckets.get(operationId);
    if (!bucket) {
      bucket = new Bucket(fallback);
      this.buckets.set(operationId, bucket);
    }
    await bucket.acquire();
  }

  observe(operationId: string, header: string | null, fallback: Limit): void {
    const parsed = header ? Number(header) : NaN;
    if (!Number.isFinite(parsed) || parsed <= 0) return;
    let bucket = this.buckets.get(operationId);
    if (!bucket) {
      bucket = new Bucket(fallback);
      this.buckets.set(operationId, bucket);
    }
    bucket.update({ rate: parsed, burst: Math.max(fallback.burst, Math.ceil(parsed)) });
  }
}
