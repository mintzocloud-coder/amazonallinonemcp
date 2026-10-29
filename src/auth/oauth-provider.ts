import type { Request, Response } from 'express';
import { randomUUID } from 'node:crypto';
import { fetchWithTimeout, LWA_REQUEST_TIMEOUT_MS } from '../core/fetch-timeout.js';
import type { AmazonRegion } from '../core/types.js';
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
import type { AmazonOAuthStore, AmazonOAuthTokens, PendingOAuth } from './persistent-oauth-store.js';
import type { SellerConnectionRepository } from './seller-connections.js';

export interface SellerCentralOAuthConfig {
  clientId:string;
  clientSecret:string;
  applicationId:string;
  redirectUri:string;
  consentUrl?:string;
  enrich:(tokens:AmazonOAuthTokens,region?:AmazonRegion)=>Promise<AmazonOAuthTokens>;
}

const REGIONAL_CONSENT_URLS:Record<AmazonRegion,string>={
  NA:'https://sellercentral.amazon.com/apps/authorize/consent',
  EU:'https://sellercentral-europe.amazon.com/apps/authorize/consent',
  FE:'https://sellercentral.amazon.co.jp/apps/authorize/consent'
};

export class SellerCentralOAuthProvider implements OAuthServerProvider {
  readonly clientsStore:AmazonOAuthStore;
  constructor(
    private readonly config:SellerCentralOAuthConfig,
    store:AmazonOAuthStore,
    private readonly connections?:SellerConnectionRepository
  ){
    this.clientsStore=store;
  }

  async authorize(client:OAuthClientInformationFull,params:AuthorizationParams,res:Response):Promise<void>{
    const pending=await this.clientsStore.createPending(client,params);
    const url=this.consentUrl('NA');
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
      amazon:r.amazon,
      familyId:r.familyId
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
    // OAuth refresh may retain or narrow the original grant, never expand it.
    // Preflight before consuming the single-use refresh token so an invalid
    // scope request cannot revoke an otherwise valid session.
    if(scopes!==undefined){
      const current=await this.clientsStore.getRefresh(refreshToken);
      if(!current||current.clientId!==client.client_id){
        throw new InvalidGrantError('Invalid refresh token');
      }
      if(scopes.some(scope=>!current.scopes.includes(scope))){
        throw new InvalidGrantError('Requested scopes exceed the original grant');
      }
    }
    const r=await this.clientsStore.takeRefresh(
      refreshToken,
      client.client_id
    );
    if(!r)throw new InvalidGrantError('Invalid refresh token');
    // Check the atomically consumed record as well: another actor must not
    // be able to change the grant between the preflight and the rotation.
    if(scopes!==undefined&&scopes.some(scope=>!r.scopes.includes(scope))){
      throw new InvalidGrantError('Requested scopes exceed the original grant');
    }
    // Keep the whole bearer lineage on one stable session family id. For
    // bearer lineages issued before multi-seller support, recover the family
    // via the seller connection list only when the seller is attached to
    // exactly ONE family: with zero or 2+ matches (same seller authorized
    // under two separate logins) mint a fresh family instead, so the refresh
    // can never silently land the lineage in another login's family.
    // The fresh family follows the same path as ensureFamilyConnection —
    // it starts empty and the bearer-bound seller is re-upserted into it.
    const matches=r.amazon.sellerId
      ? await this.connections?.findFamiliesBySellerId(r.amazon.sellerId)
      : undefined;
    const familyId=r.familyId
      ?? (matches?.length===1 ? matches[0] : undefined)
      ?? randomUUID();
    const issued=await this.clientsStore.issue({
      clientId:client.client_id,
      scopes:scopes??r.scopes,
      amazon:r.amazon,
      familyId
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

  /**
   * Start an "add another seller account" flow for an already-authenticated
   * login. Creates a pending OAuth tagged with the caller's session family
   * id and redirects to Seller Central consent; the callback upserts the new
   * seller into that family's connection list instead of issuing a bearer.
   */
  async beginAddAccount(input:{
    familyId:string;
    label?:string;
    region?:AmazonRegion;
    client:OAuthClientInformationFull;
    scopes:string[];
  },res:Response):Promise<void>{
    const pending=await this.clientsStore.createPending(
      input.client,
      {
        codeChallenge:'add-account',
        redirectUri:this.config.redirectUri,
        scopes:input.scopes
      },
      {action:'add_account',familyId:input.familyId,label:input.label,
        ...(input.region&&input.region!=='NA'?{region:input.region}:{})}
    );
    const url=this.consentUrl(input.region??'NA');
    url.searchParams.set('application_id',this.config.applicationId);
    url.searchParams.set('redirect_uri',this.config.redirectUri);
    url.searchParams.set('state',pending.id);
    url.searchParams.set('version','beta');
    res.redirect(url.toString());
  }

  /**
   * Create a Seller Central consent link for another NA seller account.
   * The family ID must come from the authenticated MCP request context,
   * never from an untrusted tool argument. The pending OAuth state is
   * single-use and expires according to OAUTH_PENDING_TTL_MS (10 minutes).
   */
  async createAddAccountLink(input: { familyId: string; label?: string; region?: AmazonRegion }): Promise<string> {
    const syntheticClient = {
      client_id: 'mcp-add-account',
      redirect_uris: [this.config.redirectUri],
      client_secret: ''
    } as unknown as OAuthClientInformationFull;
    const pending = await this.clientsStore.createPending(
      syntheticClient,
      { codeChallenge: 'mcp-add-account', redirectUri: this.config.redirectUri, scopes: [] },
      { action: 'add_account', familyId: input.familyId, label: input.label,
        ...(input.region&&input.region!=='NA'?{region:input.region}:{}) }
    );
    const url = this.consentUrl(input.region??'NA');
    url.searchParams.set('application_id', this.config.applicationId);
    url.searchParams.set('redirect_uri', this.config.redirectUri);
    url.searchParams.set('state', pending.id);
    url.searchParams.set('version', 'beta');
    return url.toString();
  }

  private consentUrl(region:AmazonRegion):URL {
    // A configured NA consent override does not override regional Seller Central hosts.
    return new URL(region==='NA'&&this.config.consentUrl
      ? this.config.consentUrl
      : REGIONAL_CONSENT_URLS[region]);
  }

  async handleAmazonCallback(req:Request,res:Response):Promise<void>{
    const state=typeof req.query.state==='string'?req.query.state:undefined;
    const code=
      typeof req.query.spapi_oauth_code==='string'?req.query.spapi_oauth_code:
      typeof req.query.code==='string'?req.query.code:undefined;
    const sellerId=typeof req.query.selling_partner_id==='string'?req.query.selling_partner_id:undefined;
    if(!state||!code){res.status(400).send('Missing Amazon OAuth state or code');return;}

    try{
      // State storage can fail (database/KMS outage); handle it like any other
      // callback failure instead of creating an unhandled rejection.
      const pending=await this.clientsStore.takePending(state);
      if(!pending){res.status(400).send('OAuth session expired');return;}

      let amazon=await this.exchangeAmazonCode(code);
      if(sellerId)amazon.sellerId=sellerId;
      amazon=await this.config.enrich(amazon,pending.region);
      const resolvedSellerId=amazon.sellerId;
      if(!resolvedSellerId)throw new Error('Seller Central did not provide selling_partner_id');

      if(pending.action==='add_account'){
        await this.handleAddAccountCallback(pending,amazon,res);
        return;
      }

      // Fresh login family: the bearer-bound seller becomes the family's
      // first (primary) connection so the account tools work immediately.
      const familyId=randomUUID();
      if(this.connections){
        await this.connections.upsertConnection(familyId,{
          sellerId:resolvedSellerId,
          refreshToken:amazon.refreshToken,
          marketplaceIds:amazon.marketplaceIds??[]
        });
      }
      const internalCode=await this.clientsStore.createCode({
        client:pending.client,
        params:pending.params,
        amazon,
        familyId
      });
      const target=new URL(pending.params.redirectUri);
      target.searchParams.set('code',internalCode);
      if(pending.params.state)target.searchParams.set('state',pending.params.state);
      res.redirect(target.toString());
    }catch{
      // Callback responses are browser-visible. Storage/provider errors can
      // include credentials or tokens; never reflect their raw messages.
      res.status(500).send('Amazon authorization could not be completed. Please retry.');
    }
  }

  private async handleAddAccountCallback(
    pending:PendingOAuth,
    amazon:AmazonOAuthTokens,
    res:Response
  ):Promise<void>{
    const familyId=pending.familyId;
    const sellerId=amazon.sellerId;
    if(!familyId||!sellerId||!this.connections){
      res.status(400).send('OAuth session expired');
      return;
    }
    const connection=await this.connections.upsertConnection(familyId,{
      sellerId,
      refreshToken:amazon.refreshToken,
      marketplaceIds:amazon.marketplaceIds??[],
      label:pending.label
    });
    res.status(200).type('html').send(
      '<!doctype html><html><head><meta charset="utf-8">'+
      '<title>Seller account connected</title></head><body>'+
      `<h1>Seller account ${escapeHtml(connection.label)} connected.</h1>`+
      '<p>You can close this window.</p></body></html>'
    );
  }

  private async exchangeAmazonCode(code:string):Promise<AmazonOAuthTokens>{    const body=new URLSearchParams({
      grant_type:'authorization_code',
      code,
      redirect_uri:this.config.redirectUri,
      client_id:this.config.clientId,
      client_secret:this.config.clientSecret
    });
    const response=await fetchWithTimeout('https://api.amazon.com/auth/o2/token',{
      method:'POST',
      headers:{'content-type':'application/x-www-form-urlencoded'},
      body
    },LWA_REQUEST_TIMEOUT_MS);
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

function escapeHtml(value:string):string{
  return value.replace(/[&<>"']/g,c=>({
    '&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'
  }[c] as string));
}
