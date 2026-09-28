import { fetchWithTimeout, LWA_REQUEST_TIMEOUT_MS } from '../core/fetch-timeout.js';

export interface AccessTokenProvider {
  getAccessToken(): Promise<string>;
  clear(): void;
}

export interface LwaCredentials {
  clientId: string;
  clientSecret: string;
  refreshToken: string;
}

export interface GrantlessLwaCredentials {
  clientId: string;
  clientSecret: string;
  scope: 'sellingpartnerapi::notifications' | 'sellingpartnerapi::migration';
}

type CachedToken = { token:string; expiresAt:number };

async function requestToken(body:URLSearchParams):Promise<CachedToken> {
  const response=await fetchWithTimeout('https://api.amazon.com/auth/o2/token',{
    method:'POST',
    headers:{'content-type':'application/x-www-form-urlencoded'},
    body
  }, LWA_REQUEST_TIMEOUT_MS);
  if(!response.ok)throw new Error(`LWA token request failed: ${response.status}`);
  const data=await response.json() as {access_token:string;expires_in:number};
  return {token:data.access_token,expiresAt:Date.now()+data.expires_in*1000};
}

export class LwaTokenManager implements AccessTokenProvider {
  private cached?:CachedToken;
  constructor(private readonly credentials:LwaCredentials) {}

  clear():void { this.cached=undefined; }

  async getAccessToken():Promise<string> {
    if(this.cached&&this.cached.expiresAt-Date.now()>300_000)return this.cached.token;
    this.cached=await requestToken(new URLSearchParams({
      grant_type:'refresh_token',
      refresh_token:this.credentials.refreshToken,
      client_id:this.credentials.clientId,
      client_secret:this.credentials.clientSecret
    }));
    return this.cached.token;
  }
}

export class GrantlessLwaTokenManager implements AccessTokenProvider {
  private cached?:CachedToken;
  constructor(private readonly credentials:GrantlessLwaCredentials) {}

  clear():void { this.cached=undefined; }

  async getAccessToken():Promise<string> {
    if(this.cached&&this.cached.expiresAt-Date.now()>300_000)return this.cached.token;
    this.cached=await requestToken(new URLSearchParams({
      grant_type:'client_credentials',
      scope:this.credentials.scope,
      client_id:this.credentials.clientId,
      client_secret:this.credentials.clientSecret
    }));
    return this.cached.token;
  }
}
