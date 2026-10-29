import { randomBytes, randomUUID } from 'node:crypto';
import { mkdir, readFile, rename, writeFile } from 'node:fs/promises';
import { dirname } from 'node:path';
import type { OAuthRegisteredClientsStore } from '@modelcontextprotocol/sdk/server/auth/clients.js';
import type { OAuthClientInformationFull } from '@modelcontextprotocol/sdk/shared/auth.js';
import type { AuthorizationParams } from '@modelcontextprotocol/sdk/server/auth/provider.js';
import { AesGcmEnvelope } from '../security/encrypted-store.js';
import type { AmazonRegion } from '../core/types.js';

export interface AmazonOAuthTokens {
  accessToken: string;
  refreshToken: string;
  expiresAt: number;
  tokenType: string;
  scope?: string;
  sellerId?: string;
  marketplaceIds?: string[];
}

export interface PendingOAuth {
  id:string;
  client:OAuthClientInformationFull;
  params:AuthorizationParams;
  createdAt:number;
  sellerId?:string;
  action?:'add_account';
  region?:AmazonRegion;
  familyId?:string;
  label?:string;
}
export interface OAuthCodeRecord {
  client:OAuthClientInformationFull;
  params:AuthorizationParams;
  amazon:AmazonOAuthTokens;
  createdAt:number;
  familyId?:string;
}
export interface OAuthAccessRecord {
  clientId:string;
  scopes:string[];
  expiresAt:number;
  refreshToken:string;
  amazon:AmazonOAuthTokens;
  familyId:string;
  /** 'service' marks a long-lived machine-client token (OpenMausBot bots, etc.).
   *  Absent/'oauth' = issued through the Seller Central OAuth flow. */
  kind?:'oauth'|'service';
  /** Stable admin-facing id for service tokens (used for list/revoke). */
  serviceId?:string;
  /** Human label given at issuance, e.g. "bhai-openmausbot". */
  serviceName?:string;
  /** Issuance timestamp for service tokens. */
  serviceCreatedAt?:number;
}
export interface OAuthRefreshRecord {
  clientId:string;
  scopes:string[];
  expiresAt:number;
  amazon:AmazonOAuthTokens;
  familyId:string;
}
/** Metadata for a service token. The raw token is NEVER returned after issuance. */
export interface ServiceTokenInfo {
  id:string;
  name:string;
  clientId:string;
  sellerId:string;
  familyId:string;
  scopes:string[];
  createdAt:number;
  expiresAt:number;
}
export interface ServiceTokenIssueInput {
  clientId:string;
  familyId:string;
  sellerId:string;
  marketplaceIds:string[];
  scopes:string[];
  name:string;
  /** Lifetime in ms. Defaults to SERVICE_TOKEN_TTL_MS (365 days). */
  ttlMs?:number;
  /** Snapshot of the seller's Amazon tokens at issuance; used only to seed the
   *  family connection. Live SP-API calls resolve through the family store. */
  amazon:AmazonOAuthTokens;
}
interface Snapshot {
  clients:Record<string,OAuthClientInformationFull>;
  pending:Record<string,PendingOAuth>;
  codes:Record<string,OAuthCodeRecord>;
  access:Record<string,OAuthAccessRecord>;
  refresh:Record<string,OAuthRefreshRecord>;
}

export interface AmazonOAuthStore extends OAuthRegisteredClientsStore {
  registerClient(
    client:OAuthClientInformationFull
  ):Promise<OAuthClientInformationFull>;
  createPending(
    client:OAuthClientInformationFull,
    params:AuthorizationParams,
    extra?:{action?:'add_account';familyId?:string;label?:string;region?:AmazonRegion}
  ):Promise<PendingOAuth>;
  getPending(
    id:string
  ):PendingOAuth|undefined|Promise<PendingOAuth|undefined>;
  updatePending(p:PendingOAuth):Promise<void>;
  takePending(id:string):Promise<PendingOAuth|undefined>;
  createCode(
    record:Omit<OAuthCodeRecord,'createdAt'>
  ):Promise<string>;
  getCode(
    code:string
  ):OAuthCodeRecord|undefined|Promise<OAuthCodeRecord|undefined>;
  takeCode(code:string):Promise<OAuthCodeRecord|undefined>;
  issue(input:{
    clientId:string;
    scopes:string[];
    amazon:AmazonOAuthTokens;
    familyId?:string;
  }):Promise<{accessToken:string;refreshToken:string;expiresIn:number}>;
  getAccess(
    token:string
  ):OAuthAccessRecord|undefined|Promise<OAuthAccessRecord|undefined>;
  getRefresh(
    token:string
  ):OAuthRefreshRecord|undefined|Promise<OAuthRefreshRecord|undefined>;
  takeRefresh(
    token:string,
    clientId:string
  ):Promise<OAuthRefreshRecord|undefined>;
  revoke(token:string):Promise<void>;
  updateAmazon(
    accessToken:string,
    amazon:AmazonOAuthTokens
  ):Promise<void>;
  /**
   * Issue a long-lived service token for a machine client (e.g. an
   * OpenMausBot bot). The token authenticates EXACTLY like an OAuth access
   * token (same /mcp auth path, same plan budget, same approval gates) but
   * without the interactive Seller Central sign-in. The raw token is returned
   * once and never stored in recoverable form outside the encrypted store.
   */
  issueServiceToken(
    input:ServiceTokenIssueInput
  ):Promise<{id:string;token:string;expiresAt:number}>;
  /** List service tokens (metadata only, never raw tokens). */
  listServiceTokens():Promise<ServiceTokenInfo[]>;
  /** Revoke a service token by its id. Returns true if one was removed. */
  revokeServiceToken(id:string):Promise<boolean>;
  /** Find the seller family for a connected sellerId (from OAuth records). */
  findFamilyIdForSeller(
    sellerId:string
  ):Promise<{
    familyId:string;
    clientId:string;
    marketplaceIds:string[];
    amazon:AmazonOAuthTokens;
  }|undefined>;
}

const EMPTY:Snapshot={clients:{},pending:{},codes:{},access:{},refresh:{}};
export const OAUTH_PENDING_TTL_MS=10*60_000;
export const OAUTH_CODE_TTL_MS=5*60_000;
export const OAUTH_ACCESS_TTL_MS=60*60_000;
export const OAUTH_REFRESH_TTL_MS=30*24*60*60_000;
/** Default service-token lifetime: 365 days. Revocable at any time. */
export const SERVICE_TOKEN_TTL_MS=365*24*60*60_000;
const PENDING_TTL=OAUTH_PENDING_TTL_MS;
const CODE_TTL=OAUTH_CODE_TTL_MS;
const ACCESS_TTL=OAUTH_ACCESS_TTL_MS;
const REFRESH_TTL=OAUTH_REFRESH_TTL_MS;

export class PersistentOAuthStore implements AmazonOAuthStore {
  private state:Snapshot=structuredClone(EMPTY);
  private writeChain:Promise<void>=Promise.resolve();

  private constructor(
    private readonly filePath:string,
    private readonly envelope:AesGcmEnvelope
  ) {}

  static async open(filePath:string,key:Buffer):Promise<PersistentOAuthStore> {
    const store=new PersistentOAuthStore(filePath,new AesGcmEnvelope(key));
    await store.load();
    return store;
  }

  async getClient(clientId:string):Promise<OAuthClientInformationFull|undefined> {
    return this.state.clients[clientId];
  }
  async registerClient(client:OAuthClientInformationFull):Promise<OAuthClientInformationFull> {
    this.state.clients[client.client_id]=client;
    await this.flush();
    return client;
  }

  async createPending(
    client:OAuthClientInformationFull,
    params:AuthorizationParams,
    extra?:{action?:'add_account';familyId?:string;label?:string;region?:AmazonRegion}
  ):Promise<PendingOAuth> {
    this.prune();
    const pending:PendingOAuth={
      id:randomUUID(),client,params,createdAt:Date.now(),
      ...(extra?.action?{action:extra.action}:{}),
      ...(extra?.familyId?{familyId:extra.familyId}:{}),
      ...(extra?.label?{label:extra.label}:{}),
      ...(extra?.region?{region:extra.region}:{})
    };
    this.state.pending[pending.id]=pending;
    await this.flush();
    return pending;
  }
  getPending(id:string):PendingOAuth|undefined {
    const p=this.state.pending[id];
    if(!p) return;
    if(Date.now()-p.createdAt>PENDING_TTL){delete this.state.pending[id];void this.flush();return;}
    return p;
  }
  async updatePending(p:PendingOAuth):Promise<void>{this.state.pending[p.id]=p;await this.flush();}
  async takePending(id:string):Promise<PendingOAuth|undefined>{
    const p=this.getPending(id);
    if(p){delete this.state.pending[id];await this.flush();}
    return p;
  }

  async createCode(record:Omit<OAuthCodeRecord,'createdAt'>):Promise<string>{
    const code=randomBytes(32).toString('base64url');
    this.state.codes[code]={...record,createdAt:Date.now()};
    await this.flush();
    return code;
  }
  getCode(code:string):OAuthCodeRecord|undefined{
    const r=this.state.codes[code];
    if(!r)return;
    if(Date.now()-r.createdAt>CODE_TTL){delete this.state.codes[code];void this.flush();return;}
    return r;
  }
  async takeCode(code:string):Promise<OAuthCodeRecord|undefined>{
    const r=this.getCode(code);
    if(r){delete this.state.codes[code];await this.flush();}
    return r;
  }

  async issue(input:{clientId:string;scopes:string[];amazon:AmazonOAuthTokens;familyId?:string}){
    const accessToken=randomBytes(32).toString('base64url');
    const refreshToken=randomBytes(32).toString('base64url');
    const now=Date.now();
    const familyId=input.familyId??randomUUID();
    this.state.access[accessToken]={
      clientId:input.clientId,scopes:input.scopes,expiresAt:now+ACCESS_TTL,refreshToken,amazon:input.amazon,familyId
    };
    this.state.refresh[refreshToken]={
      clientId:input.clientId,scopes:input.scopes,expiresAt:now+REFRESH_TTL,amazon:input.amazon,familyId
    };
    await this.flush();
    return {accessToken,refreshToken,expiresIn:Math.floor(ACCESS_TTL/1000)};
  }
  getAccess(token:string):OAuthAccessRecord|undefined{
    const r=this.state.access[token];
    if(!r)return;
    if(r.expiresAt<=Date.now()){delete this.state.access[token];void this.flush();return;}
    return r;
  }
  getRefresh(token:string):OAuthRefreshRecord|undefined{
    const r=this.state.refresh[token];
    if(!r)return;
    if(r.expiresAt<=Date.now()){delete this.state.refresh[token];void this.flush();return;}
    return r;
  }
  async takeRefresh(
    token:string,
    clientId:string
  ):Promise<OAuthRefreshRecord|undefined>{
    const r=this.getRefresh(token);
    if(!r||r.clientId!==clientId)return undefined;
    delete this.state.refresh[token];
    for(const [key,value] of Object.entries(this.state.access)){
      if(value.refreshToken===token)delete this.state.access[key];
    }
    await this.flush();
    return r;
  }
  async revoke(token:string):Promise<void>{
    const a=this.state.access[token];
    if(a){delete this.state.access[token];delete this.state.refresh[a.refreshToken];await this.flush();return;}
    if(this.state.refresh[token]){
      delete this.state.refresh[token];
      for(const [k,v] of Object.entries(this.state.access)) if(v.refreshToken===token) delete this.state.access[k];
      await this.flush();
    }
  }
  async updateAmazon(accessToken:string,amazon:AmazonOAuthTokens):Promise<void>{
    const a=this.state.access[accessToken];
    if(!a)return;
    a.amazon=amazon;
    const r=this.state.refresh[a.refreshToken];
    if(r)r.amazon=amazon;
    await this.flush();
  }

  async issueServiceToken(
    input:ServiceTokenIssueInput
  ):Promise<{id:string;token:string;expiresAt:number}>{
    const id=randomUUID();
    const token=`zst_${randomBytes(32).toString('base64url')}`;
    const now=Date.now();
    const expiresAt=now+(input.ttlMs??SERVICE_TOKEN_TTL_MS);
    this.state.access[token]={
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
    await this.flush();
    return {id,token,expiresAt};
  }

  async listServiceTokens():Promise<ServiceTokenInfo[]>{
    const now=Date.now();
    const out:ServiceTokenInfo[]=[];
    for(const record of Object.values(this.state.access)){
      if(record.kind!=='service'||!record.serviceId)continue;
      if(record.expiresAt<=now)continue;
      out.push({
        id:record.serviceId,
        name:record.serviceName??'',
        clientId:record.clientId,
        sellerId:record.amazon.sellerId??'',
        familyId:record.familyId,
        scopes:record.scopes,
        createdAt:record.serviceCreatedAt??record.expiresAt,
        expiresAt:record.expiresAt
      });
    }
    return out;
  }

  async revokeServiceToken(id:string):Promise<boolean>{
    for(const [token,record] of Object.entries(this.state.access)){
      if(record.kind==='service'&&record.serviceId===id){
        delete this.state.access[token];
        await this.flush();
        return true;
      }
    }
    return false;
  }

  async findFamilyIdForSeller(
    sellerId:string
  ):Promise<{
    familyId:string;
    clientId:string;
    marketplaceIds:string[];
    amazon:AmazonOAuthTokens;
  }|undefined>{
    const now=Date.now();
    const scan:(r:{
      amazon:AmazonOAuthTokens;
      familyId:string;
      clientId:string;
      expiresAt:number;
    })=>{familyId:string;clientId:string;marketplaceIds:string[];amazon:AmazonOAuthTokens}|undefined=(
      r
    )=>{
      if(r.expiresAt<=now)return undefined;
      if(r.amazon.sellerId!==sellerId)return undefined;
      return {
        familyId:r.familyId,
        clientId:r.clientId,
        marketplaceIds:r.amazon.marketplaceIds??[],
        amazon:r.amazon
      };
    };
    for(const record of Object.values(this.state.access)){
      const hit=scan(record);
      if(hit)return hit;
    }
    for(const record of Object.values(this.state.refresh)){
      const hit=scan(record);
      if(hit)return hit;
    }
    return undefined;
  }

  private prune():void{
    const now=Date.now();
    for(const [k,v] of Object.entries(this.state.pending)) if(now-v.createdAt>PENDING_TTL) delete this.state.pending[k];
    for(const [k,v] of Object.entries(this.state.codes)) if(now-v.createdAt>CODE_TTL) delete this.state.codes[k];
    for(const [k,v] of Object.entries(this.state.access)) if(v.expiresAt<=now) delete this.state.access[k];
    for(const [k,v] of Object.entries(this.state.refresh)) if(v.expiresAt<=now) delete this.state.refresh[k];
  }

  private async load():Promise<void>{
    try{
      const encrypted=await readFile(this.filePath,'utf8');
      this.state=this.envelope.decrypt<Snapshot>(encrypted);
      this.prune();
    }catch(error){
      if((error as NodeJS.ErrnoException).code!=='ENOENT') throw error;
    }
  }
  private flush():Promise<void>{
    const write=async()=>{
      await mkdir(dirname(this.filePath),{recursive:true});
      const temp=`${this.filePath}.tmp`;
      await writeFile(temp,this.envelope.encrypt(this.state),{encoding:'utf8',mode:0o600});
      await rename(temp,this.filePath);
    };
    // A failed write must not poison the chain: recover so the next flush
    // retries instead of every future flush throwing the stale error forever.
    this.writeChain=this.writeChain.then(write,write);
    return this.writeChain;
  }
}
