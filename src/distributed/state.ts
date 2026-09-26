import { Pool } from 'pg';
import { AesGcmEnvelope } from '../security/encrypted-store.js';
import { resolveKmsStateDataKey } from '../security/kms-key.js';
import type { AuditStore } from '../core/audit.js';
import type { IdempotencyStore } from '../core/idempotency.js';
import type { RateLimiter } from '../core/rate-limiter.js';
import type { JobStore } from '../jobs/job-store.js';
import type { NotificationEventStore } from '../events/store.js';
import type { AmazonOAuthStore } from '../auth/persistent-oauth-store.js';
import type { AdsStore } from '../ads/store.js';
import type { ApprovalReplayStore } from '../security/approval.js';
import {
  initializePostgresSchema,
  PostgresAdsStore,
  PostgresAuditStore,
  PostgresJobStore,
  PostgresNotificationEventStore,
  PostgresOAuthStore
} from './postgres.js';
import {
  connectRedis,
  RedisApprovalReplayStore,
  RedisIdempotencyStore,
  RedisOperationRateLimiter,
  type RedisConnection
} from './redis.js';

export interface DistributedState {
  readonly pool:Pool;
  readonly redis:RedisConnection;
  readonly envelope:AesGcmEnvelope;
  readonly oauthStore:AmazonOAuthStore;
  readonly adsStore:AdsStore;
  readonly auditStore:AuditStore;
  readonly idempotencyStore:IdempotencyStore;
  readonly jobStore:JobStore;
  readonly eventStore:NotificationEventStore;
  readonly approvalReplayStore:ApprovalReplayStore;
  readonly spRateLimiter:RateLimiter;
  readonly adsRateLimiter:RateLimiter;
  close():Promise<void>;
}

let active:DistributedState|undefined;

function required(env:NodeJS.ProcessEnv,key:string):string {
  const value=env[key];
  if(!value)throw new Error(key+' is required when STATE_BACKEND=distributed');
  return value;
}

export async function initializeDistributedState(
  env=process.env
):Promise<DistributedState|undefined> {
  if((env.STATE_BACKEND||'file')!=='distributed')return undefined;
  if(active)return active;

  const postgresUrl=required(env,'POSTGRES_URL');
  const redisUrl=required(env,'REDIS_URL');
  const kmsKeyId=required(env,'STATE_KMS_KEY_ID');

  const pool=new Pool({
    connectionString:postgresUrl,
    max:Math.max(2,Number(env.POSTGRES_POOL_MAX||20)),
    ssl:env.POSTGRES_SSL==='true'
      ? {
          rejectUnauthorized:
            env.POSTGRES_SSL_REJECT_UNAUTHORIZED!=='false'
        }
      : undefined
  });

  let redis:RedisConnection|undefined;
  try{
    await pool.query('SELECT 1');
    await initializePostgresSchema(pool);

    const stateKey=await resolveKmsStateDataKey(pool,{
      keyId:kmsKeyId,
      region:env.STATE_KMS_REGION||env.AWS_REGION
    });
    const envelope=new AesGcmEnvelope(stateKey);
    // AesGcmEnvelope holds its own Buffer reference. Keep the data key only in
    // process memory for the lifetime of the service.
    redis=await connectRedis(redisUrl);

    const state:DistributedState={
      pool,
      redis,
      envelope,
      oauthStore:new PostgresOAuthStore(pool,envelope),
      adsStore:new PostgresAdsStore(pool,envelope),
      auditStore:new PostgresAuditStore(pool),
      idempotencyStore:new RedisIdempotencyStore(redis),
      jobStore:new PostgresJobStore(pool,envelope),
      eventStore:new PostgresNotificationEventStore(pool,envelope),
      approvalReplayStore:new RedisApprovalReplayStore(redis),
      spRateLimiter:new RedisOperationRateLimiter(
        redis,
        'amazonmcp:ratelimit:spapi:'
      ),
      adsRateLimiter:new RedisOperationRateLimiter(
        redis,
        'amazonmcp:ratelimit:ads:'
      ),
      async close(){
        await Promise.allSettled([
          redis!.quit(),
          pool.end()
        ]);
      }
    };
    active=state;
    return state;
  }catch(error){
    if(redis){
      await redis.disconnect().catch(()=>undefined);
    }
    await pool.end().catch(()=>undefined);
    throw error;
  }
}

export function getDistributedState():DistributedState|undefined {
  return active;
}

export async function closeDistributedState():Promise<void> {
  const current=active;
  active=undefined;
  if(current)await current.close();
}
