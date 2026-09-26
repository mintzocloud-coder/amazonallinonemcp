import type { Request, Response } from 'express';
import type {
  OAuthClientInformationFull,
  OAuthTokenRevocationRequest,
  OAuthTokens
} from '@modelcontextprotocol/sdk/shared/auth.js';
import type {
  AuthorizationParams,
  OAuthServerProvider
} from '@modelcontextprotocol/sdk/server/auth/provider.js';
import type { AuthInfo } from '@modelcontextprotocol/sdk/server/auth/types.js';
import { InvalidGrantError, InvalidTokenError } from '@modelcontextprotocol/sdk/server/auth/errors.js';
import type { AmazonOAuthStore, AmazonOAuthTokens } from './persistent-oauth-store.js';

export interface SellerCentralOAuthConfig {
  clientId:string;
  clientSecret:string;
  applicationId:string;
  redirectUri:string;
  consentUrl?:string;
  enrich:(tokens:AmazonOAuthTokens)=>Promise<AmazonOAuthTokens>;
}

export class SellerCentralOAuthProvider implements OAuthServerProvider {
  readonly clientsStore:AmazonOAuthStore;
  constructor(private readonly config:SellerCentralOAuthConfig,store:AmazonOAuthStore){
    this.clientsStore=store;
  }

  async authorize(client:OAuthClientInformationFull,params:AuthorizationParams,res:Response):Promise<void>{
    const pending=await this.clientsStore.createPending(client,params);
    const url=new URL(this.config.consentUrl??'https://sellercentral.amazon.com/apps/authorize/consent');
    url.searchParams.set('application_id',this.config.applicationId);
    url.searchParams.set('redirect_uri',this.config.redirectUri);
    url.searchParams.set('state',pending.id);
    url.searchParams.set('version','beta');
    res.redirect(url.toString());
  }

  async challengeForAuthorizationCode(_client:OAuthClientInformationFull,authorizationCode:string):Promise<string>{
    const r=await this.clientsStore.getCode(authorizationCode);
    if(!r)throw new InvalidGrantError('Invalid authorization code');
    return r.params.codeChallenge;
  }

  async exchangeAuthorizationCode(
    client:OAuthClientInformationFull,
    code:string
  ):Promise<OAuthTokens>{
    const r=await this.clientsStore.takeCode(code);
    if(!r||r.client.client_id!==client.client_id)throw new InvalidGrantError('Invalid authorization code');
    const issued=await this.clientsStore.issue({
      clientId:client.client_id,
      scopes:r.params.scopes??[],
      amazon:r.amazon
    });
    return {
      access_token:issued.accessToken,
      refresh_token:issued.refreshToken,
      expires_in:issued.expiresIn,
      token_type:'bearer',
      scope:(r.params.scopes??[]).join(' ')
    };
  }

  async exchangeRefreshToken(
    client:OAuthClientInformationFull,
    refreshToken:string,
    scopes?:string[]
  ):Promise<OAuthTokens>{
    const r=await this.clientsStore.getRefresh(refreshToken);
    if(!r||r.clientId!==client.client_id)throw new InvalidGrantError('Invalid refresh token');
    await this.clientsStore.revoke(refreshToken);
    const issued=await this.clientsStore.issue({
      clientId:client.client_id,
      scopes:scopes??r.scopes,
      amazon:r.amazon
    });
    return {
      access_token:issued.accessToken,
      refresh_token:issued.refreshToken,
      expires_in:issued.expiresIn,
      token_type:'bearer',
      scope:(scopes??r.scopes).join(' ')
    };
  }

  async verifyAccessToken(token:string):Promise<AuthInfo>{
    const r=await this.clientsStore.getAccess(token);
    if(!r)throw new InvalidTokenError('Invalid or expired token');
    return {
      token,
      clientId:r.clientId,
      scopes:r.scopes,
      expiresAt:Math.floor(r.expiresAt/1000),
      extra:{sellerId:r.amazon.sellerId,marketplaceIds:r.amazon.marketplaceIds}
    };
  }

  async revokeToken(_client:OAuthClientInformationFull,request:OAuthTokenRevocationRequest):Promise<void>{
    await this.clientsStore.revoke(request.token);
  }

  async handleAmazonCallback(req:Request,res:Response):Promise<void>{
    const state=typeof req.query.state==='string'?req.query.state:undefined;
    const code=
      typeof req.query.spapi_oauth_code==='string'?req.query.spapi_oauth_code:
      typeof req.query.code==='string'?req.query.code:undefined;
    const sellerId=typeof req.query.selling_partner_id==='string'?req.query.selling_partner_id:undefined;
    if(!state||!code){res.status(400).send('Missing Amazon OAuth state or code');return;}

    const pending=await this.clientsStore.takePending(state);
    if(!pending){res.status(400).send('OAuth session expired');return;}

    try{
      let amazon=await this.exchangeAmazonCode(code);
      if(sellerId)amazon.sellerId=sellerId;
      amazon=await this.config.enrich(amazon);
      const internalCode=await this.clientsStore.createCode({
        client:pending.client,
        params:pending.params,
        amazon
      });
      const target=new URL(pending.params.redirectUri);
      target.searchParams.set('code',internalCode);
      if(pending.params.state)target.searchParams.set('state',pending.params.state);
      res.redirect(target.toString());
    }catch(error){
      res.status(500).send(error instanceof Error?error.message:String(error));
    }
  }

  private async exchangeAmazonCode(code:string):Promise<AmazonOAuthTokens>{
    const body=new URLSearchParams({
      grant_type:'authorization_code',
      code,
      redirect_uri:this.config.redirectUri,
      client_id:this.config.clientId,
      client_secret:this.config.clientSecret
    });
    const response=await fetch('https://api.amazon.com/auth/o2/token',{
      method:'POST',
      headers:{'content-type':'application/x-www-form-urlencoded'},
      body
    });
    if(!response.ok)throw new Error(`Amazon OAuth exchange failed: ${response.status}`);
    const data=await response.json() as {
      access_token:string;refresh_token?:string;expires_in:number;token_type:string;scope?:string;
    };
    if(!data.refresh_token)throw new Error('Amazon did not return a refresh token');
    return {
      accessToken:data.access_token,
      refreshToken:data.refresh_token,
      expiresAt:Date.now()+data.expires_in*1000,
      tokenType:data.token_type,
      scope:data.scope
    };
  }
}
