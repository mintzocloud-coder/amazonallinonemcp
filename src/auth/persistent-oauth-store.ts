import { randomBytes, randomUUID } from 'node:crypto';
import { mkdir, readFile, rename, writeFile } from 'node:fs/promises';
import { dirname } from 'node:path';
import type { OAuthRegisteredClientsStore } from '@modelcontextprotocol/sdk/server/auth/clients.js';
import type { OAuthClientInformationFull } from '@modelcontextprotocol/sdk/shared/auth.js';
import type { AuthorizationParams } from '@modelcontextprotocol/sdk/server/auth/provider.js';
import { AesGcmEnvelope } from '../security/encrypted-store.js';

export interface AmazonOAuthTokens {
  accessToken: string;
  refreshToken: string;
  expiresAt: number;
  tokenType: string;
  scope?: string;
  sellerId?: string;
  marketplaceIds?: string[];
}

interface Pending {
  id:string;
  client:OAuthClientInformationFull;
  params:AuthorizationParams;
  createdAt:number;
  sellerId?:string;
}
interface CodeRecord {
  client:OAuthClientInformationFull;
  params:AuthorizationParams;
  amazon:AmazonOAuthTokens;
  createdAt:number;
}
interface AccessRecord {
  clientId:string;
  scopes:string[];
  expiresAt:number;
  refreshToken:string;
  amazon:AmazonOAuthTokens;
}
interface RefreshRecord {
  clientId:string;
  scopes:string[];
  expiresAt:number;
  amazon:AmazonOAuthTokens;
}
interface Snapshot {
  clients:Record<string,OAuthClientInformationFull>;
  pending:Record<string,Pending>;
  codes:Record<string,CodeRecord>;
  access:Record<string,AccessRecord>;
  refresh:Record<string,RefreshRecord>;
}

const EMPTY:Snapshot={clients:{},pending:{},codes:{},access:{},refresh:{}};
const PENDING_TTL=10*60_000;
const CODE_TTL=5*60_000;
const ACCESS_TTL=60*60_000;
const REFRESH_TTL=30*24*60*60_000;

export class PersistentOAuthStore implements OAuthRegisteredClientsStore {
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

  async createPending(client:OAuthClientInformationFull,params:AuthorizationParams):Promise<Pending> {
    this.prune();
    const pending:Pending={id:randomUUID(),client,params,createdAt:Date.now()};
    this.state.pending[pending.id]=pending;
    await this.flush();
    return pending;
  }
  getPending(id:string):Pending|undefined {
    const p=this.state.pending[id];
    if(!p) return;
    if(Date.now()-p.createdAt>PENDING_TTL){delete this.state.pending[id];void this.flush();return;}
    return p;
  }
  async updatePending(p:Pending):Promise<void>{this.state.pending[p.id]=p;await this.flush();}
  async takePending(id:string):Promise<Pending|undefined>{
    const p=this.getPending(id);
    if(p){delete this.state.pending[id];await this.flush();}
    return p;
  }

  async createCode(record:Omit<CodeRecord,'createdAt'>):Promise<string>{
    const code=randomBytes(32).toString('base64url');
    this.state.codes[code]={...record,createdAt:Date.now()};
    await this.flush();
    return code;
  }
  getCode(code:string):CodeRecord|undefined{
    const r=this.state.codes[code];
    if(!r)return;
    if(Date.now()-r.createdAt>CODE_TTL){delete this.state.codes[code];void this.flush();return;}
    return r;
  }
  async takeCode(code:string):Promise<CodeRecord|undefined>{
    const r=this.getCode(code);
    if(r){delete this.state.codes[code];await this.flush();}
    return r;
  }

  async issue(input:{clientId:string;scopes:string[];amazon:AmazonOAuthTokens}){
    const accessToken=randomBytes(32).toString('base64url');
    const refreshToken=randomBytes(32).toString('base64url');
    const now=Date.now();
    this.state.access[accessToken]={
      clientId:input.clientId,scopes:input.scopes,expiresAt:now+ACCESS_TTL,refreshToken,amazon:input.amazon
    };
    this.state.refresh[refreshToken]={
      clientId:input.clientId,scopes:input.scopes,expiresAt:now+REFRESH_TTL,amazon:input.amazon
    };
    await this.flush();
    return {accessToken,refreshToken,expiresIn:Math.floor(ACCESS_TTL/1000)};
  }
  getAccess(token:string):AccessRecord|undefined{
    const r=this.state.access[token];
    if(!r)return;
    if(r.expiresAt<=Date.now()){delete this.state.access[token];void this.flush();return;}
    return r;
  }
  getRefresh(token:string):RefreshRecord|undefined{
    const r=this.state.refresh[token];
    if(!r)return;
    if(r.expiresAt<=Date.now()){delete this.state.refresh[token];void this.flush();return;}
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
    this.writeChain=this.writeChain.then(async()=>{
      await mkdir(dirname(this.filePath),{recursive:true});
      const temp=`${this.filePath}.tmp`;
      await writeFile(temp,this.envelope.encrypt(this.state),{encoding:'utf8',mode:0o600});
      await rename(temp,this.filePath);
    });
    return this.writeChain;
  }
}
