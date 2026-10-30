import { randomBytes, randomUUID } from 'node:crypto';
import type { Pool, PoolClient } from 'pg';
import type { OAuthClientInformationFull } from '@modelcontextprotocol/sdk/shared/auth.js';
import type { AuthorizationParams } from '@modelcontextprotocol/sdk/server/auth/provider.js';
import { AesGcmEnvelope } from '../security/encrypted-store.js';
import type { AuditStore } from '../core/audit.js';
import type { AuditRecord } from '../core/types.js';
import type { Job, JobStore } from '../jobs/job-store.js';
import type {
  EventStatus,
  NotificationEventRecord,
  NotificationEventStore
} from '../events/store.js';
import type { AdsRegion, AdsSession } from '../ads/context.js';
import type { AdsStore, PendingAdsLink } from '../ads/store.js';
import type { AmazonRegion } from '../core/types.js';
import type {
  AmazonOAuthStore,
  AmazonOAuthTokens,
  OAuthAccessRecord,
  OAuthCodeRecord,
  OAuthRefreshRecord,
  PendingOAuth
} from '../auth/persistent-oauth-store.js';
import {
  OAUTH_ACCESS_TTL_MS,
  OAUTH_CODE_TTL_MS,
  OAUTH_PENDING_TTL_MS,
  OAUTH_REFRESH_TTL_MS,
  SERVICE_TOKEN_TTL_MS
} from '../auth/persistent-oauth-store.js';
import type {
  ServiceTokenInfo,
  ServiceTokenIssueInput
} from '../auth/persistent-oauth-store.js';

const ADS_PENDING_TTL_MS=10*60_000;

export async function initializePostgresSchema(pool:Pool):Promise<void> {
  await pool.query(
    'CREATE TABLE IF NOT EXISTS amazon_mcp_meta ('+
    'key text PRIMARY KEY, value text NOT NULL, updated_at timestamptz NOT NULL DEFAULT now())'
  );
  await pool.query(
    'CREATE TABLE IF NOT EXISTS amazon_mcp_kv ('+
    'namespace text NOT NULL, key text NOT NULL, value text NOT NULL, '+
    'expires_at timestamptz NULL, updated_at timestamptz NOT NULL DEFAULT now(), '+
    'PRIMARY KEY(namespace,key))'
  );
  await pool.query(
    'CREATE INDEX IF NOT EXISTS amazon_mcp_kv_expiry_idx '+
    'ON amazon_mcp_kv(expires_at) WHERE expires_at IS NOT NULL'
  );
  await pool.query(
    'CREATE TABLE IF NOT EXISTS amazon_mcp_jobs ('+
    'id text PRIMARY KEY, owner_id text NULL, kind text NOT NULL, status text NOT NULL, '+
    'created_at timestamptz NOT NULL, updated_at timestamptz NOT NULL, value text NOT NULL)'
  );
  await pool.query(
    'CREATE INDEX IF NOT EXISTS amazon_mcp_jobs_owner_idx '+
    'ON amazon_mcp_jobs(owner_id,updated_at)'
  );
  await pool.query(
    'CREATE TABLE IF NOT EXISTS amazon_mcp_events ('+
    'id text PRIMARY KEY, seller_id text NOT NULL, status text NOT NULL, attempts integer NOT NULL, '+
    'next_attempt_at timestamptz NULL, received_at timestamptz NOT NULL, '+
    'updated_at timestamptz NOT NULL, value text NOT NULL)'
  );
  await pool.query(
    'CREATE INDEX IF NOT EXISTS amazon_mcp_events_claim_idx '+
    'ON amazon_mcp_events(seller_id,status,next_attempt_at,received_at,id)'
  );
  await pool.query(
    'CREATE TABLE IF NOT EXISTS amazon_mcp_client_plans ('+
    "client_id text PRIMARY KEY, plan text NOT NULL CHECK(plan IN ('free','paid')), "+
    'updated_at timestamptz NOT NULL DEFAULT now())'
  );
  await pool.query(
    'CREATE TABLE IF NOT EXISTS amazon_mcp_client_usage ('+
    'client_id text NOT NULL, day date NOT NULL, count integer NOT NULL, '+
    'PRIMARY KEY(client_id,day))'
  );
  await pool.query(
    'CREATE TABLE IF NOT EXISTS amazon_mcp_audit ('+
    'id bigserial PRIMARY KEY, seller_id text NOT NULL, operation_id text NOT NULL, '+
    'at timestamptz NOT NULL, record jsonb NOT NULL)'
  );
  await pool.query(
    'CREATE INDEX IF NOT EXISTS amazon_mcp_audit_seller_time_idx '+
    'ON amazon_mcp_audit(seller_id,at DESC)'
  );
}

export async function getPostgresMeta(
  pool:Pool,
  key:string
):Promise<string|undefined> {
  const result=await pool.query<{value:string}>(
    'SELECT value FROM amazon_mcp_meta WHERE key=$1',
    [key]
  );
  return result.rows[0]?.value;
}

export async function setPostgresMetaIfAbsent(
  pool:Pool,
  key:string,
  value:string
):Promise<boolean> {
  const result=await pool.query(
    'INSERT INTO amazon_mcp_meta(key,value) VALUES($1,$2) '+
    'ON CONFLICT(key) DO NOTHING RETURNING key',
    [key,value]
  );
  return result.rowCount===1;
}

interface KvWrite {
  namespace:string;
  key:string;
  value:unknown;
  ttlMs?:number;
}

class PostgresEncryptedKv {
  constructor(
    private readonly pool:Pool,
    private readonly envelope:AesGcmEnvelope
  ) {}

  async get<T>(namespace:string,key:string):Promise<T|undefined> {
    const result=await this.pool.query<{value:string}>(
      'SELECT value FROM amazon_mcp_kv '+
      'WHERE namespace=$1 AND key=$2 AND (expires_at IS NULL OR expires_at>now())',
      [namespace,key]
    );
    const raw=result.rows[0]?.value;
    return raw ? this.envelope.decrypt<T>(raw) : undefined;
  }

  async put<T>(
    namespace:string,
    key:string,
    value:T,
    ttlMs?:number
  ):Promise<void> {
    const expiresAt=ttlMs===undefined
      ? null
      : new Date(Date.now()+Math.max(1,ttlMs)).toISOString();
    await this.pool.query(
      'INSERT INTO amazon_mcp_kv(namespace,key,value,expires_at,updated_at) '+
      'VALUES($1,$2,$3,$4,now()) '+
      'ON CONFLICT(namespace,key) DO UPDATE SET '+
      'value=EXCLUDED.value,expires_at=EXCLUDED.expires_at,updated_at=now()',
      [namespace,key,this.envelope.encrypt(value),expiresAt]
    );
  }

  async putMany(writes:KvWrite[]):Promise<void> {
    const client=await this.pool.connect();
    try{
      await client.query('BEGIN');
      for(const write of writes){
        const expiresAt=write.ttlMs===undefined
          ? null
          : new Date(Date.now()+Math.max(1,write.ttlMs)).toISOString();
        await client.query(
          'INSERT INTO amazon_mcp_kv(namespace,key,value,expires_at,updated_at) '+
          'VALUES($1,$2,$3,$4,now()) '+
          'ON CONFLICT(namespace,key) DO UPDATE SET '+
          'value=EXCLUDED.value,expires_at=EXCLUDED.expires_at,updated_at=now()',
          [
            write.namespace,
            write.key,
            this.envelope.encrypt(write.value),
            expiresAt
          ]
        );
      }
      await client.query('COMMIT');
    }catch(error){
      await client.query('ROLLBACK');
      throw error;
    }finally{
      client.release();
    }
  }

  async take<T>(namespace:string,key:string):Promise<T|undefined> {
    const result=await this.pool.query<{value:string}>(
      'DELETE FROM amazon_mcp_kv '+
      'WHERE namespace=$1 AND key=$2 AND (expires_at IS NULL OR expires_at>now()) '+
      'RETURNING value',
      [namespace,key]
    );
    const raw=result.rows[0]?.value;
    return raw ? this.envelope.decrypt<T>(raw) : undefined;
  }

  async delete(namespace:string,key:string):Promise<void> {
    await this.pool.query(
      'DELETE FROM amazon_mcp_kv WHERE namespace=$1 AND key=$2',
      [namespace,key]
    );
  }
}

export class PostgresOAuthStore implements AmazonOAuthStore {
  private readonly kv:PostgresEncryptedKv;

  constructor(
    private readonly pool:Pool,
    private readonly envelope:AesGcmEnvelope
  ) {
    this.kv=new PostgresEncryptedKv(pool,envelope);
  }

  getClient(clientId:string):Promise<OAuthClientInformationFull|undefined> {
    return this.kv.get('oauth.clients',clientId);
  }

  async registerClient(
    client:OAuthClientInformationFull
  ):Promise<OAuthClientInformationFull> {
    await this.kv.put('oauth.clients',client.client_id,client);
    return client;
  }

  async createPending(
    client:OAuthClientInformationFull,
    params:AuthorizationParams,
    extra?:{action?:'add_account';familyId?:string;label?:string;region?:AmazonRegion}
  ):Promise<PendingOAuth> {
    const pending:PendingOAuth={
      id:randomUUID(),
      client,
      params,
      createdAt:Date.now(),
      ...(extra?.action?{action:extra.action}:{}),
      ...(extra?.familyId?{familyId:extra.familyId}:{}),
      ...(extra?.label?{label:extra.label}:{}),
      ...(extra?.region?{region:extra.region}:{})
    };
    await this.kv.put(
      'oauth.pending',
      pending.id,
      pending,
      OAUTH_PENDING_TTL_MS
    );
    return pending;
  }

  getPending(id:string):Promise<PendingOAuth|undefined> {
    return this.kv.get('oauth.pending',id);
  }

  async updatePending(pending:PendingOAuth):Promise<void> {
    await this.kv.put(
      'oauth.pending',
      pending.id,
      pending,
      Math.max(1,pending.createdAt+OAUTH_PENDING_TTL_MS-Date.now())
    );
  }

  takePending(id:string):Promise<PendingOAuth|undefined> {
    return this.kv.take('oauth.pending',id);
  }

  async createCode(
    record:Omit<OAuthCodeRecord,'createdAt'>
  ):Promise<string> {
    const code=randomBytes(32).toString('base64url');
    const value:OAuthCodeRecord={...record,createdAt:Date.now()};
    await this.kv.put('oauth.codes',code,value,OAUTH_CODE_TTL_MS);
    return code;
  }

  getCode(code:string):Promise<OAuthCodeRecord|undefined> {
    return this.kv.get('oauth.codes',code);
  }

  takeCode(code:string):Promise<OAuthCodeRecord|undefined> {
    return this.kv.take('oauth.codes',code);
  }

  async issue(input:{
    clientId:string;
    scopes:string[];
    amazon:AmazonOAuthTokens;
    familyId?:string;
  }):Promise<{accessToken:string;refreshToken:string;expiresIn:number}> {
    const accessToken=randomBytes(32).toString('base64url');
    const refreshToken=randomBytes(32).toString('base64url');
    const now=Date.now();
    const familyId=input.familyId??randomUUID();
    const access:OAuthAccessRecord={
      clientId:input.clientId,
      scopes:input.scopes,
      expiresAt:now+OAUTH_ACCESS_TTL_MS,
      refreshToken,
      amazon:input.amazon,
      familyId
    };
    const refresh:OAuthRefreshRecord={
      clientId:input.clientId,
      scopes:input.scopes,
      expiresAt:now+OAUTH_REFRESH_TTL_MS,
      amazon:input.amazon,
      familyId
    };
    await this.kv.putMany([
      {
        namespace:'oauth.access',
        key:accessToken,
        value:access,
        ttlMs:OAUTH_ACCESS_TTL_MS
      },
      {
        namespace:'oauth.refresh',
        key:refreshToken,
        value:refresh,
        ttlMs:OAUTH_REFRESH_TTL_MS
      },
      {
        namespace:'oauth.refresh_access',
        key:refreshToken,
        value:{accessToken},
        ttlMs:OAUTH_REFRESH_TTL_MS
      }
    ]);
    return {
      accessToken,
      refreshToken,
      expiresIn:Math.floor(OAUTH_ACCESS_TTL_MS/1000)
    };
  }

  getAccess(token:string):Promise<OAuthAccessRecord|undefined> {
    return this.kv.get('oauth.access',token);
  }

  getRefresh(token:string):Promise<OAuthRefreshRecord|undefined> {
    return this.kv.get('oauth.refresh',token);
  }

  async takeRefresh(
    token:string,
    clientId:string
  ):Promise<OAuthRefreshRecord|undefined> {
    const client=await this.pool.connect();
    try{
      await client.query('BEGIN');
      const result=await client.query<{value:string}>(
        "SELECT value FROM amazon_mcp_kv WHERE namespace='oauth.refresh' "+
        'AND key=$1 AND (expires_at IS NULL OR expires_at>now()) FOR UPDATE',
        [token]
      );
      const raw=result.rows[0]?.value;
      if(!raw){
        await client.query('COMMIT');
        return undefined;
      }
      const refresh=this.envelope.decrypt<OAuthRefreshRecord>(raw);
      if(refresh.clientId!==clientId){
        await client.query('COMMIT');
        return undefined;
      }

      const linkResult=await client.query<{value:string}>(
        "SELECT value FROM amazon_mcp_kv WHERE namespace='oauth.refresh_access' "+
        'AND key=$1 FOR UPDATE',
        [token]
      );
      const linkRaw=linkResult.rows[0]?.value;
      const link=linkRaw
        ? this.envelope.decrypt<{accessToken:string}>(linkRaw)
        : undefined;

      await client.query(
        "DELETE FROM amazon_mcp_kv WHERE namespace IN ('oauth.refresh','oauth.refresh_access') AND key=$1",
        [token]
      );
      if(link){
        await client.query(
          "DELETE FROM amazon_mcp_kv WHERE namespace='oauth.access' AND key=$1",
          [link.accessToken]
        );
      }
      await client.query('COMMIT');
      return refresh;
    }catch(error){
      await client.query('ROLLBACK');
      throw error;
    }finally{
      client.release();
    }
  }

  async revoke(token:string):Promise<void> {
    const access=await this.getAccess(token);
    if(access){
      await Promise.all([
        this.kv.delete('oauth.access',token),
        this.kv.delete('oauth.refresh',access.refreshToken),
        this.kv.delete('oauth.refresh_access',access.refreshToken)
      ]);
      return;
    }

    const refresh=await this.getRefresh(token);
    if(!refresh)return;
    const link=await this.kv.get<{accessToken:string}>(
      'oauth.refresh_access',
      token
    );
    await Promise.all([
      this.kv.delete('oauth.refresh',token),
      this.kv.delete('oauth.refresh_access',token),
      link
        ? this.kv.delete('oauth.access',link.accessToken)
        : Promise.resolve()
    ]);
  }

  async updateAmazon(
    accessToken:string,
    amazon:AmazonOAuthTokens
  ):Promise<void> {
    const access=await this.getAccess(accessToken);
    if(!access)return;
    access.amazon=amazon;
    const refresh=await this.getRefresh(access.refreshToken);
    if(refresh)refresh.amazon=amazon;

    const writes:KvWrite[]=[{
      namespace:'oauth.access',
      key:accessToken,
      value:access,
      ttlMs:Math.max(1,access.expiresAt-Date.now())
    }];
    if(refresh){
      writes.push({
        namespace:'oauth.refresh',
        key:access.refreshToken,
        value:refresh,
        ttlMs:Math.max(1,refresh.expiresAt-Date.now())
      });
    }
    await this.kv.putMany(writes);
  }

  /**
   * The service-token index is shared by every replica. A read-then-write
   * through independent pool queries loses entries when two admins issue or
   * revoke tokens concurrently. Serialize index mutations in one transaction.
   *
   * The index itself must never expire with an individual token: a short-lived
   * token must not make longer-lived tokens invisible to list/revoke.
   */
  private async withServiceTokenIndex<T>(
    mutate:(client:PoolClient,index:string[])=>Promise<{result:T;changed:boolean}>
  ):Promise<T> {
    const client=await this.pool.connect();
    try{
      await client.query('BEGIN');
      await client.query('SELECT pg_advisory_xact_lock(617932, 20261030)');
      const current=await client.query<{value:string}>(
        "SELECT value FROM amazon_mcp_kv WHERE namespace='oauth.service_tokens' "+
        "AND key='index' FOR UPDATE"
      );
      const index=current.rows[0]
        ? this.envelope.decrypt<string[]>(current.rows[0].value)
        : [];
      const {result,changed}=await mutate(client,index);
      if(changed){
        await client.query(
          'INSERT INTO amazon_mcp_kv(namespace,key,value,expires_at,updated_at) '+
          "VALUES('oauth.service_tokens','index',$1,NULL,now()) "+
          'ON CONFLICT(namespace,key) DO UPDATE SET '+
          'value=EXCLUDED.value,expires_at=NULL,updated_at=now()',
          [this.envelope.encrypt(index)]
        );
      }
      await client.query('COMMIT');
      return result;
    }catch(error){
      await client.query('ROLLBACK').catch(()=>undefined);
      throw error;
    }finally{
      client.release();
    }
  }

  async issueServiceToken(
    input:ServiceTokenIssueInput
  ):Promise<{id:string;token:string;expiresAt:number}>{
    const id=randomUUID();
    const token=`zst_${randomBytes(32).toString('base64url')}`;
    const now=Date.now();
    const ttlMs=input.ttlMs??SERVICE_TOKEN_TTL_MS;
    const expiresAt=now+ttlMs;
    const record:OAuthAccessRecord={
      clientId:input.clientId,
      scopes:input.scopes,
      expiresAt,
      refreshToken:'',
      amazon:input.amazon,
      familyId:input.familyId,
      kind:'service',
      serviceId:id,
      serviceName:input.name,
      serviceCreatedAt:now
    };
    const info:ServiceTokenInfo={
      id,
      name:input.name,
      clientId:input.clientId,
      sellerId:input.sellerId,
      familyId:input.familyId,
      scopes:input.scopes,
      createdAt:now,
      expiresAt
    };
    return this.withServiceTokenIndex(async(client,index)=>{
      const expiry=new Date(Math.max(now+1,expiresAt)).toISOString();
      await client.query(
        'INSERT INTO amazon_mcp_kv(namespace,key,value,expires_at,updated_at) '+
        'VALUES($1,$2,$3,$4,now())',
        ['oauth.access',token,this.envelope.encrypt(record),expiry]
      );
      await client.query(
        'INSERT INTO amazon_mcp_kv(namespace,key,value,expires_at,updated_at) '+
        'VALUES($1,$2,$3,$4,now())',
        ['oauth.service_tokens',id,this.envelope.encrypt({info,token}),expiry]
      );
      index.push(id);
      return {result:{id,token,expiresAt},changed:true};
    });
  }

  async listServiceTokens():Promise<ServiceTokenInfo[]>{
    const index=(await this.kv.get<string[]>('oauth.service_tokens','index'))??[];
    const out:ServiceTokenInfo[]=[];
    for(const id of index){
      const meta=await this.kv.get<{info:ServiceTokenInfo;token:string}>(
        'oauth.service_tokens',id
      );
      if(!meta)continue;
      const live=await this.getAccess(meta.token);
      if(!live)continue;
      out.push(meta.info);
    }
    return out;
  }

  async revokeServiceToken(id:string):Promise<boolean>{
    return this.withServiceTokenIndex(async(client,index)=>{
      const row=await client.query<{value:string}>(
        "SELECT value FROM amazon_mcp_kv WHERE namespace='oauth.service_tokens' "+
        'AND key=$1 AND (expires_at IS NULL OR expires_at>now()) FOR UPDATE',
        [id]
      );
      if(!row.rows[0])return {result:false,changed:false};
      const meta=this.envelope.decrypt<{info:ServiceTokenInfo;token:string}>(
        row.rows[0].value
      );
      await client.query(
        "DELETE FROM amazon_mcp_kv WHERE (namespace='oauth.access' AND key=$1) "+
        "OR (namespace='oauth.service_tokens' AND key=$2)",
        [meta.token,id]
      );
      const position=index.indexOf(id);
      if(position>=0)index.splice(position,1);
      return {result:true,changed:true};
    });
  }

  async findFamilyIdForSeller(
    sellerId:string
  ):Promise<{
    familyId:string;
    clientId:string;
    marketplaceIds:string[];
    amazon:AmazonOAuthTokens;
  }|undefined>{
    // Admin-only, rare: scan the two small token namespaces for the seller.
    const result=await this.pool.query<{value:string}>(
      "SELECT value FROM amazon_mcp_kv WHERE namespace IN ('oauth.access','oauth.refresh') "+
      'AND (expires_at IS NULL OR expires_at>now())'
    );
    const now=Date.now();
    for(const row of result.rows){
      const record=this.envelope.decrypt<
        {amazon:AmazonOAuthTokens;familyId:string;clientId:string;expiresAt:number}
      >(row.value);
      if(record.expiresAt<=now)continue;
      if(record.amazon.sellerId!==sellerId)continue;
      return {
        familyId:record.familyId,
        clientId:record.clientId,
        marketplaceIds:record.amazon.marketplaceIds??[],
        amazon:record.amazon
      };
    }
    return undefined;
  }
}

export class PostgresAdsStore implements AdsStore {
  private readonly kv:PostgresEncryptedKv;

  constructor(
    pool:Pool,
    envelope:AesGcmEnvelope
  ) {
    this.kv=new PostgresEncryptedKv(pool,envelope);
  }

  getSeller(sellerId:string):Promise<AdsSession|undefined> {
    return this.kv.get('ads.sellers',sellerId);
  }

  setSeller(session:AdsSession):Promise<void> {
    return this.kv.put('ads.sellers',session.sellerId,session);
  }

  unlinkSeller(sellerId:string):Promise<void> {
    return this.kv.delete('ads.sellers',sellerId);
  }

  async createPending(
    sellerId:string,
    region:AdsRegion
  ):Promise<string> {
    const state=randomBytes(32).toString('base64url');
    const pending:PendingAdsLink={
      state,
      sellerId,
      region,
      createdAt:Date.now()
    };
    await this.kv.put(
      'ads.pending',
      state,
      pending,
      ADS_PENDING_TTL_MS
    );
    return state;
  }

  takePending(state:string):Promise<PendingAdsLink|undefined> {
    return this.kv.take('ads.pending',state);
  }
}

export class PostgresJobStore implements JobStore {
  constructor(
    private readonly pool:Pool,
    private readonly envelope:AesGcmEnvelope
  ) {}

  async create(
    kind:string,
    input:unknown,
    ownerId?:string
  ):Promise<Job> {
    const now=new Date().toISOString();
    const job:Job={
      id:randomUUID(),
      ownerId,
      kind,
      status:'queued',
      input,
      createdAt:now,
      updatedAt:now
    };
    await this.pool.query(
      'INSERT INTO amazon_mcp_jobs('+
      'id,owner_id,kind,status,created_at,updated_at,value) '+
      'VALUES($1,$2,$3,$4,$5,$6,$7)',
      [
        job.id,
        job.ownerId??null,
        job.kind,
        job.status,
        job.createdAt,
        job.updatedAt,
        this.envelope.encrypt(job)
      ]
    );
    return job;
  }

  async get(
    id:string,
    ownerId?:string
  ):Promise<Job|undefined> {
    const result=await this.pool.query<{value:string;owner_id:string|null}>(
      'SELECT value,owner_id FROM amazon_mcp_jobs WHERE id=$1',
      [id]
    );
    const row=result.rows[0];
    if(!row)return undefined;
    if(ownerId&&row.owner_id!==ownerId)return undefined;
    return this.envelope.decrypt<Job>(row.value);
  }

  async update(
    id:string,
    patch:Partial<Job>,
    ownerId?:string
  ):Promise<void> {
    const client=await this.pool.connect();
    try{
      await client.query('BEGIN');
      const result=await client.query<{value:string;owner_id:string|null}>(
        'SELECT value,owner_id FROM amazon_mcp_jobs WHERE id=$1 FOR UPDATE',
        [id]
      );
      const row=result.rows[0];
      if(!row||(ownerId&&row.owner_id!==ownerId)){
        throw new Error('Job not found');
      }
      const current=this.envelope.decrypt<Job>(row.value);
      const next:Job={
        ...current,
        ...patch,
        id,
        ownerId:current.ownerId,
        updatedAt:new Date().toISOString()
      };
      await client.query(
        'UPDATE amazon_mcp_jobs SET kind=$2,status=$3,updated_at=$4,value=$5 WHERE id=$1',
        [
          id,
          next.kind,
          next.status,
          next.updatedAt,
          this.envelope.encrypt(next)
        ]
      );
      await client.query('COMMIT');
    }catch(error){
      await client.query('ROLLBACK');
      throw error;
    }finally{
      client.release();
    }
  }
}

export class PostgresNotificationEventStore implements NotificationEventStore {
  constructor(
    private readonly pool:Pool,
    private readonly envelope:AesGcmEnvelope
  ) {}

  async putIfAbsent(
    record:NotificationEventRecord
  ):Promise<{created:boolean;record:NotificationEventRecord}> {
    const result=await this.pool.query(
      'INSERT INTO amazon_mcp_events('+
      'id,seller_id,status,attempts,next_attempt_at,received_at,updated_at,value) '+
      'VALUES($1,$2,$3,$4,$5,$6,$7,$8) '+
      'ON CONFLICT(id) DO NOTHING RETURNING id',
      [
        record.id,
        record.sellerId,
        record.status,
        record.attempts,
        record.nextAttemptAt??null,
        record.receivedAt,
        record.updatedAt,
        this.envelope.encrypt(record)
      ]
    );
    if(result.rowCount===1)return {created:true,record};
    const existing=await this.get(record.id,record.sellerId);
    if(!existing)throw new Error('Notification event conflict without readable row');
    return {created:false,record:existing};
  }

  async get(
    id:string,
    sellerId?:string
  ):Promise<NotificationEventRecord|undefined> {
    const result=await this.pool.query<{seller_id:string;value:string}>(
      'SELECT seller_id,value FROM amazon_mcp_events WHERE id=$1',
      [id]
    );
    const row=result.rows[0];
    if(!row)return undefined;
    if(sellerId&&row.seller_id!==sellerId)return undefined;
    return this.envelope.decrypt<NotificationEventRecord>(row.value);
  }

  async list(
    sellerId:string,
    input:{status?:EventStatus;limit?:number;after?:string}={}
  ):Promise<NotificationEventRecord[]> {
    const limit=Math.min(Math.max(input.limit??100,1),500);
    const values:unknown[]=[sellerId];
    const clauses=['seller_id=$1'];

    if(input.status){
      values.push(input.status);
      clauses.push('status=$'+values.length);
    }

    if(input.after){
      const anchor=await this.pool.query<{
        received_at:Date|string;
        id:string;
      }>(
        'SELECT received_at,id FROM amazon_mcp_events '+
        'WHERE id=$1 AND seller_id=$2',
        [input.after,sellerId]
      );
      const row=anchor.rows[0];
      if(row){
        values.push(row.received_at);
        const receivedIndex=values.length;
        values.push(row.id);
        const idIndex=values.length;
        clauses.push(
          '(received_at,id)>($'+receivedIndex+'::timestamptz,$'+idIndex+')'
        );
      }
    }

    values.push(limit);
    const query=
      'SELECT value FROM amazon_mcp_events WHERE '+
      clauses.join(' AND ')+
      ' ORDER BY received_at,id LIMIT $'+values.length;
    const result=await this.pool.query<{value:string}>(query,values);
    return result.rows.map(row=>
      this.envelope.decrypt<NotificationEventRecord>(row.value)
    );
  }

  async mark(
    id:string,
    sellerId:string,
    patch:Partial<
      Pick<
        NotificationEventRecord,
        'status'|'attempts'|'lastError'|'nextAttemptAt'
      >
    >
  ):Promise<NotificationEventRecord> {
    const client=await this.pool.connect();
    try{
      await client.query('BEGIN');
      const current=await this.lockEvent(client,id,sellerId);
      if(!current)throw new Error('Notification event not found');
      const next:NotificationEventRecord={
        ...current,
        ...patch,
        id:current.id,
        sellerId:current.sellerId,
        updatedAt:new Date().toISOString()
      };
      await this.writeEvent(client,next);
      await client.query('COMMIT');
      return next;
    }catch(error){
      await client.query('ROLLBACK');
      throw error;
    }finally{
      client.release();
    }
  }

  async nextPending(
    sellerId:string,
    now=new Date()
  ):Promise<NotificationEventRecord|undefined> {
    const result=await this.pool.query<{value:string}>(
      'SELECT value FROM amazon_mcp_events '+
      "WHERE seller_id=$1 AND status IN ('pending','failed') "+
      'AND (next_attempt_at IS NULL OR next_attempt_at<=$2) '+
      'ORDER BY received_at,id LIMIT 1',
      [sellerId,now.toISOString()]
    );
    const raw=result.rows[0]?.value;
    return raw
      ? this.envelope.decrypt<NotificationEventRecord>(raw)
      : undefined;
  }

  async claimNext(
    sellerId:string,
    now=new Date()
  ):Promise<NotificationEventRecord|undefined> {
    const client=await this.pool.connect();
    try{
      await client.query('BEGIN');
      const result=await client.query<{value:string}>(
        'SELECT value FROM amazon_mcp_events '+
        "WHERE seller_id=$1 AND status IN ('pending','failed') "+
        'AND (next_attempt_at IS NULL OR next_attempt_at<=$2) '+
        'ORDER BY received_at,id FOR UPDATE SKIP LOCKED LIMIT 1',
        [sellerId,now.toISOString()]
      );
      const raw=result.rows[0]?.value;
      if(!raw){
        await client.query('COMMIT');
        return undefined;
      }
      const current=this.envelope.decrypt<NotificationEventRecord>(raw);
      const claimed:NotificationEventRecord={
        ...current,
        status:'processing',
        attempts:current.attempts+1,
        lastError:undefined,
        nextAttemptAt:undefined,
        updatedAt:new Date().toISOString()
      };
      await this.writeEvent(client,claimed);
      await client.query('COMMIT');
      return claimed;
    }catch(error){
      await client.query('ROLLBACK');
      throw error;
    }finally{
      client.release();
    }
  }

  private async lockEvent(
    client:PoolClient,
    id:string,
    sellerId:string
  ):Promise<NotificationEventRecord|undefined> {
    const result=await client.query<{value:string}>(
      'SELECT value FROM amazon_mcp_events '+
      'WHERE id=$1 AND seller_id=$2 FOR UPDATE',
      [id,sellerId]
    );
    const raw=result.rows[0]?.value;
    return raw
      ? this.envelope.decrypt<NotificationEventRecord>(raw)
      : undefined;
  }

  private async writeEvent(
    client:PoolClient,
    record:NotificationEventRecord
  ):Promise<void> {
    await client.query(
      'UPDATE amazon_mcp_events SET status=$3,attempts=$4,'+
      'next_attempt_at=$5,updated_at=$6,value=$7 WHERE id=$1 AND seller_id=$2',
      [
        record.id,
        record.sellerId,
        record.status,
        record.attempts,
        record.nextAttemptAt??null,
        record.updatedAt,
        this.envelope.encrypt(record)
      ]
    );
  }
}

export class PostgresAuditStore implements AuditStore {
  constructor(private readonly pool:Pool) {}

  async append(record:AuditRecord):Promise<void> {
    await this.pool.query(
      'INSERT INTO amazon_mcp_audit(seller_id,operation_id,at,record) '+
      'VALUES($1,$2,$3,$4::jsonb)',
      [
        record.sellerId,
        record.operationId,
        record.at,
        JSON.stringify(record)
      ]
    );
  }
}
