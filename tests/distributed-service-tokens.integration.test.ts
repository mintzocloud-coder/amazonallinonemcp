import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { randomUUID } from 'node:crypto';
import { Pool } from 'pg';
import { AesGcmEnvelope } from '../src/security/encrypted-store.js';
import { initializePostgresSchema, PostgresOAuthStore } from '../src/distributed/postgres.js';

// Two independent pools simulate replicas sharing one disposable database.
const url=process.env.TEST_POSTGRES_URL;
describe.skipIf(!url)('distributed service token index concurrency',()=>{
  let poolA:Pool;
  let poolB:Pool;
  const envelope=new AesGcmEnvelope(Buffer.alloc(32,77));
  const prefix='service-token-integration-'+randomUUID();
  const issued:{id:string;token:string}[]=[];

  beforeAll(async()=>{
    poolA=new Pool({connectionString:url});
    poolB=new Pool({connectionString:url});
    await initializePostgresSchema(poolA);
  });

  afterAll(async()=>{
    if(poolA&&poolB){
      const store=new PostgresOAuthStore(poolA,envelope);
      for(const token of issued){
        await store.revokeServiceToken(token.id).catch(()=>undefined);
      }
    }
    await Promise.all([poolA?.end(),poolB?.end()]);
  });

  it('preserves all concurrent issues, encrypted tokens and a nonexpiring index',async()=>{
    const a=new PostgresOAuthStore(poolA,envelope);
    const b=new PostgresOAuthStore(poolB,envelope);
    const tokens=await Promise.all(Array.from({length:20},(_,i)=>
      (i%2?a:b).issueServiceToken({
        clientId:prefix+'-client',
        familyId:prefix+'-family',
        sellerId:prefix+'-seller',
        marketplaceIds:['ATVPDKIKX0DER'],
        scopes:['mcp:tools'],
        name:prefix+'-'+i,
        ttlMs:i===0?10_000:120_000,
        amazon:{
          accessToken:'synthetic-access-token',
          refreshToken:'synthetic-refresh-token',
          expiresAt:Date.now()+120_000,
          tokenType:'bearer',
          sellerId:prefix+'-seller',
          marketplaceIds:['ATVPDKIKX0DER']
        }
      })
    ));
    issued.push(...tokens);
    const listed=(await b.listServiceTokens()).filter(t=>t.name.startsWith(prefix));
    expect(listed).toHaveLength(20);
    expect(new Set(listed.map(t=>t.id)).size).toBe(20);
    const index=await poolA.query<{expires_at:Date|null;value:string}>(
      "SELECT expires_at,value FROM amazon_mcp_kv WHERE namespace='oauth.service_tokens' AND key='index'"
    );
    expect(index.rows[0].expires_at).toBeNull();
    expect(index.rows[0].value).not.toContain(tokens[0].token);
    expect((await a.getAccess(tokens[0].token))?.serviceId).toBe(tokens[0].id);

    // Simultaneous revocations must not erase unrelated index entries.
    const revoked=await Promise.all(tokens.slice(0,10).map((t,i)=>
      (i%2?a:b).revokeServiceToken(t.id)
    ));
    expect(revoked).toEqual(Array(10).fill(true));
    expect(await b.getAccess(tokens[0].token)).toBeUndefined();
    const remaining=(await a.listServiceTokens()).filter(t=>t.name.startsWith(prefix));
    expect(new Set(remaining.map(t=>t.id))).toEqual(
      new Set(tokens.slice(10).map(t=>t.id))
    );
    expect(await b.revokeServiceToken(tokens[0].id)).toBe(false);
  });
});
