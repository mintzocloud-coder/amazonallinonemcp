import { createClient, type RedisClientType } from 'redis';
import type { IdempotencyStore } from '../core/idempotency.js';
import type { ApprovalReplayStore } from '../security/approval.js';
import type { Limit, RateLimiter } from '../core/rate-limiter.js';

export type RedisConnection=RedisClientType<{}, {}, {}, 3, {}>;

function keyPart(value:string):string {
  return Buffer.from(value,'utf8').toString('base64url');
}

export async function connectRedis(url:string):Promise<RedisConnection> {
  const client=createClient({url});
  client.on('error',error=>{
    console.error(
      'Redis client error:',
      error instanceof Error?error.message:String(error)
    );
  });
  await client.connect();
  await client.ping();
  return client;
}

export class RedisIdempotencyStore implements IdempotencyStore {
  constructor(
    private readonly client:RedisConnection,
    private readonly prefix='amazonmcp:idempotency:'
  ) {}

  async get(key:string):Promise<unknown|undefined> {
    const raw=await this.client.get(this.prefix+keyPart(key));
    if(raw===null)return undefined;
    return JSON.parse(raw) as unknown;
  }

  async reserve(key:string,value:unknown):Promise<boolean> {
    const expiresAt=
      value &&
      typeof value==='object' &&
      typeof (value as Record<string,unknown>).expiresAt==='number'
        ? (value as {expiresAt:number}).expiresAt
        : Date.now()+15*60_000;
    const ttl=Math.max(1,expiresAt-Date.now());
    const result=await this.client.set(
      this.prefix+keyPart(key),
      JSON.stringify(value),
      {NX:true,PX:ttl}
    );
    return result==='OK';
  }

  async delete(key:string):Promise<void> {
    await this.client.del(this.prefix+keyPart(key));
  }

  async set(key:string,value:unknown):Promise<void> {
    const expiresAt=
      value &&
      typeof value==='object' &&
      typeof (value as Record<string,unknown>).expiresAt==='number'
        ? (value as {expiresAt:number}).expiresAt
        : Date.now()+15*60_000;
    const ttl=Math.max(1,expiresAt-Date.now());
    await this.client.set(
      this.prefix+keyPart(key),
      JSON.stringify(value),
      {PX:ttl}
    );
  }
}

export class RedisApprovalReplayStore implements ApprovalReplayStore {
  constructor(
    private readonly client:RedisConnection,
    private readonly prefix='amazonmcp:approval-replay:'
  ) {}

  async consume(jti:string,exp:number):Promise<void> {
    const ttlSeconds=Math.max(1,exp-Math.floor(Date.now()/1000));
    const result=await this.client.set(
      this.prefix+keyPart(jti),
      '1',
      {NX:true,EX:ttlSeconds}
    );
    if(result!=='OK')throw new Error('Approval token already used');
  }
}

const ACQUIRE_SCRIPT=[
  "local key=KEYS[1]",
  "local fallbackRate=tonumber(ARGV[1])",
  "local fallbackBurst=tonumber(ARGV[2])",
  "local ttl=tonumber(ARGV[3])",
  "local nowParts=redis.call('TIME')",
  "local now=tonumber(nowParts[1])*1000+math.floor(tonumber(nowParts[2])/1000)",
  "local rate=tonumber(redis.call('HGET',key,'rate')) or fallbackRate",
  "local burst=tonumber(redis.call('HGET',key,'burst')) or fallbackBurst",
  "if rate<=0 then rate=fallbackRate end",
  "if burst<1 then burst=fallbackBurst end",
  "local tokens=tonumber(redis.call('HGET',key,'tokens'))",
  "local last=tonumber(redis.call('HGET',key,'last'))",
  "if not tokens then tokens=burst end",
  "if not last then last=now end",
  "local elapsed=math.max(0,now-last)/1000",
  "tokens=math.min(burst,tokens+elapsed*rate)",
  "local wait=0",
  "if tokens>=1 then",
  "  tokens=tokens-1",
  "else",
  "  wait=math.ceil(((1-tokens)/rate)*1000)",
  "end",
  "redis.call('HSET',key,'tokens',tokens,'last',now,'rate',rate,'burst',burst)",
  "redis.call('PEXPIRE',key,ttl)",
  "return wait"
].join('\n');

export class RedisOperationRateLimiter implements RateLimiter {
  constructor(
    private readonly client:RedisConnection,
    private readonly prefix:string,
    private readonly bucketTtlMs=60*60_000
  ) {}

  async acquire(
    sellerId:string,
    operationId:string,
    fallback:Limit
  ):Promise<void> {
    const redisKey=this.prefix+keyPart(sellerId+'\n'+operationId);
    for(;;){
      const result=await this.client.eval(ACQUIRE_SCRIPT,{
        keys:[redisKey],
        arguments:[
          String(fallback.rate),
          String(fallback.burst),
          String(this.bucketTtlMs)
        ]
      });
      const wait=Number(result);
      if(!Number.isFinite(wait)||wait<=0)return;
      await new Promise(resolve=>setTimeout(resolve,Math.max(5,wait)));
    }
  }

  async observe(
    sellerId:string,
    operationId:string,
    header:string|null,
    fallback:Limit
  ):Promise<void> {
    const parsed=header?Number(header):NaN;
    if(!Number.isFinite(parsed)||parsed<=0)return;
    const burst=Math.max(fallback.burst,Math.ceil(parsed));
    const redisKey=this.prefix+keyPart(sellerId+'\n'+operationId);
    await this.client.hSet(redisKey,{
      rate:String(parsed),
      burst:String(burst)
    });
    await this.client.pExpire(redisKey,this.bucketTtlMs);
  }
}
