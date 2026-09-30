import { describe, expect, it, beforeEach } from 'vitest';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { randomBytes } from 'node:crypto';
import {
  PersistentOAuthStore,
  SERVICE_TOKEN_TTL_MS,
  type AmazonOAuthTokens
} from '../src/auth/persistent-oauth-store.js';

const amazonTokens=(sellerId:string):AmazonOAuthTokens=>({
  accessToken:'amz-access',
  refreshToken:'amz-refresh',
  expiresAt:Date.now()+3600_000,
  tokenType:'bearer',
  sellerId,
  marketplaceIds:['ATVPDKIKX0DER']
});

describe('service tokens (machine clients)',()=>{
  let dir:string;
  let store:PersistentOAuthStore;
  beforeEach(async()=>{
    dir=await mkdtemp(join(tmpdir(),'amazon-mcp-svc-'));
    store=await PersistentOAuthStore.open(join(dir,'oauth.json'),randomBytes(32));
  });

  const issue=()=>store.issueServiceToken({
    clientId:'client-1',
    familyId:'fam-1',
    sellerId:'SELLER1',
    marketplaceIds:['ATVPDKIKX0DER'],
    scopes:['mcp:tools'],
    name:'bhai-openmausbot',
    amazon:amazonTokens('SELLER1')
  });

  it('issues a prefixed token with ~365d expiry and service metadata',async()=>{
    const {id,token,expiresAt}=await issue();
    expect(id).toMatch(/^[0-9a-f-]{36}$/);
    expect(token.startsWith('zst_')).toBe(true);
    expect(token.length).toBeGreaterThan(40);
    const drift=Math.abs(expiresAt-(Date.now()+SERVICE_TOKEN_TTL_MS));
    expect(drift).toBeLessThan(60_000);

    const record=await store.getAccess(token);
    expect(record?.kind).toBe('service');
    expect(record?.serviceId).toBe(id);
    expect(record?.serviceName).toBe('bhai-openmausbot');
    expect(record?.clientId).toBe('client-1');
    expect(record?.familyId).toBe('fam-1');
    expect(record?.scopes).toEqual(['mcp:tools']);
    expect(record?.amazon.sellerId).toBe('SELLER1');
  });

  it('lists metadata without ever exposing raw tokens',async()=>{
    const {id,token}=await issue();
    const list=await store.listServiceTokens();
    expect(list).toHaveLength(1);
    expect(list[0]?.id).toBe(id);
    expect(list[0]?.name).toBe('bhai-openmausbot');
    expect(list[0]?.sellerId).toBe('SELLER1');
    expect(list[0]?.clientId).toBe('client-1');
    expect(JSON.stringify(list)).not.toContain(token);
  });

  it('revokes by id and the token stops verifying immediately',async()=>{
    const {id,token}=await issue();
    expect(await store.revokeServiceToken(id)).toBe(true);
    expect(await store.getAccess(token)).toBeUndefined();
    expect(await store.listServiceTokens()).toHaveLength(0);
    expect(await store.revokeServiceToken(id)).toBe(false);
    expect(await store.revokeServiceToken('nope')).toBe(false);
  });

  it('does not list or verify expired service tokens',async()=>{
    const issued=await store.issueServiceToken({
      clientId:'client-1',
      familyId:'fam-1',
      sellerId:'SELLER1',
      marketplaceIds:['ATVPDKIKX0DER'],
      scopes:['mcp:tools'],
      name:'short-lived',
      amazon:amazonTokens('SELLER1'),
      ttlMs:1
    });
    await new Promise(r=>setTimeout(r,10));
    expect(await store.getAccess(issued.token)).toBeUndefined();
    expect(await store.listServiceTokens()).toHaveLength(0);
  });

  it('finds the seller family from a live OAuth session',async()=>{
    const oauth=await store.issue({
      clientId:'client-9',
      scopes:['mcp:tools'],
      amazon:amazonTokens('SELLER9'),
      familyId:'fam-9'
    });
    expect(oauth.accessToken.startsWith('zst_')).toBe(false);
    const found=await store.findFamilyIdForSeller('SELLER9');
    expect(found?.familyId).toBe('fam-9');
    expect(found?.clientId).toBe('client-9');
    expect(found?.marketplaceIds).toEqual(['ATVPDKIKX0DER']);
    expect(found?.amazon.sellerId).toBe('SELLER9');
  });

  it('returns undefined from findFamilyIdForSeller when the seller never connected',async()=>{
    expect(await store.findFamilyIdForSeller('GHOST')).toBeUndefined();
  });

  it('keeps OAuth-issued tokens unmarked and unaffected',async()=>{
    const dir2=await mkdtemp(join(tmpdir(),'amazon-mcp-svc2-'));
    try{
      const s2=await PersistentOAuthStore.open(join(dir2,'oauth.json'),randomBytes(32));
      const oauth=await s2.issue({
        clientId:'c',scopes:['mcp:tools'],amazon:amazonTokens('S'),familyId:'f'
      });
      const rec=await s2.getAccess(oauth.accessToken);
      expect(rec?.kind).toBeUndefined();
      expect(await s2.listServiceTokens()).toHaveLength(0);
    }finally{
      await rm(dir2,{recursive:true,force:true});
    }
  });
});
