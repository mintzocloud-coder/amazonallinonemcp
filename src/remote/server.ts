import { randomUUID } from 'node:crypto';
import type { Server } from 'node:http';
import type { NextFunction, Request, Response } from 'express';
import { StreamableHTTPServerTransport } from '@modelcontextprotocol/sdk/server/streamableHttp.js';
import { createMcpExpressApp } from '@modelcontextprotocol/sdk/server/express.js';
import { requireBearerAuth } from '@modelcontextprotocol/sdk/server/auth/middleware/bearerAuth.js';
import { isInitializeRequest } from '@modelcontextprotocol/sdk/types.js';
import type { AuthInfo } from '@modelcontextprotocol/sdk/server/auth/types.js';
import { createMcpServer } from '../server.js';
import { runtimeForCurrentSession, appConfigFromEnv } from '../runtime.js';
import { withAmazonSession } from '../auth/context.js';
import { PersistentOAuthStore, type AmazonOAuthTokens } from '../auth/persistent-oauth-store.js';
import { SellerCentralOAuthProvider } from '../auth/oauth-provider.js';
import { setAddAccountLinkProvider } from '../auth/add-account-link.js';
import {
  SellerConnectionStore,
  ensureFamilyConnection,
  selectSellerConnection,
  withSellerConnections
} from '../auth/seller-connections.js';
import { endpointForRegion, regionForMarketplace } from '../core/marketplaces.js';
import { fetchWithTimeout, SP_API_REQUEST_TIMEOUT_MS } from '../core/fetch-timeout.js';
import type { AmazonRegion } from '../core/types.js';
import { ApprovalAuthority, decodeApprovalSecret, withApprovalGrant } from '../security/approval.js';
import { AdsSessionStore } from '../ads/store.js';
import { AdsOAuthController } from '../ads/oauth.js';
import { withAdsSession, type AdsRegion } from '../ads/context.js';
import { AesGcmEnvelope } from '../security/encrypted-store.js';
import { remoteListenAddress, remoteTrustProxyHops, validateRemoteEnvironment } from '../config/production.js';
import { metrics } from '../observability/metrics.js';
import { FileEventStore } from '../events/store.js';
import { ClientPlanStore, FREE_TIER_DAILY_CALL_LIMIT, type ClientPlan } from './client-plans.js';
import { NotificationSqsWorker, parseSqsSources } from '../events/sqs-worker.js';
import { NotificationProcessor } from '../events/processor.js';
import { NotificationProcessorRunner } from '../events/runner.js';
import { createNotificationWebhookHandler } from '../events/webhook-handler.js';
import { initializeDistributedState, closeDistributedState } from '../distributed/state.js';
import { PostgresSellerConnectionStore, PostgresClientPlanStore } from '../distributed/tenant-state.js';
import { ownedSessionTransport, sessionOwnerKey } from './session-owner.js';

function toolCallMetadata(body:unknown):{toolName?:string;scopeId?:string;sellerId?:string}{
  if(!body||typeof body!=='object')return {};
  const root=body as Record<string,unknown>;
  if(root.method!=='tools/call')return {};
  const params=root.params;
  if(!params||typeof params!=='object')return {};
  const p=params as Record<string,unknown>;
  const toolName=typeof p.name==='string'?p.name:undefined;
  const args=p.arguments;
  let scopeId: string|undefined;
  let sellerId: string|undefined;
  if(args&&typeof args==='object'){
    const values=args as Record<string,unknown>;
    const value=
      values.marketplaceId ??
      values.profileId ??
      values.advertiserAccountId;
    if(typeof value==='string')scopeId=value;
    if(typeof value==='number')scopeId=String(value);
    const sellerValue=values.sellerId;
    if(typeof sellerValue==='string'&&sellerValue.trim())sellerId=sellerValue.trim();
  }
  return {toolName,scopeId,sellerId};
}

function bearerMatches(req:Request,expected:string):boolean{
  const value=req.headers.authorization;
  return value===`Bearer ${expected}`;
}


function encryptionKey(env:NodeJS.ProcessEnv):Buffer {
  const raw=env.TOKEN_ENCRYPTION_KEY;
  if(!raw)throw new Error('TOKEN_ENCRYPTION_KEY is required in remote mode');
  if(/^[0-9a-f]{64}$/i.test(raw))return Buffer.from(raw,'hex');
  const b64=Buffer.from(raw,'base64');
  if(b64.length===32)return b64;
  throw new Error('TOKEN_ENCRYPTION_KEY must be 32 bytes encoded as 64 hex chars or base64');
}

async function enrichAmazonTokens(
  tokens:AmazonOAuthTokens,
  env:NodeJS.ProcessEnv,
  region?:AmazonRegion
):Promise<AmazonOAuthTokens> {
  if(!tokens.sellerId)throw new Error('Seller Central did not provide selling_partner_id');
  const bootstrap=env.SP_API_BOOTSTRAP_MARKETPLACE_ID || env.DEFAULT_MARKETPLACE_ID || 'ATVPDKIKX0DER';
  const url=new URL('/sellers/v1/marketplaceParticipations',endpointForRegion(region??regionForMarketplace(bootstrap)));
  const response=await fetchWithTimeout(url,{
    headers:{
      'x-amz-access-token':tokens.accessToken,
      'user-agent':'amazonallinonemcp/0.2.0 (Language=TypeScript)'
    }
  },SP_API_REQUEST_TIMEOUT_MS);
  if(!response.ok)throw new Error(`Unable to resolve marketplace participations: ${response.status}`);
  const data=await response.json() as {
    payload?:Array<{marketplace?:{id?:string};participation?:{isParticipating?:boolean}}>
  };
  const marketplaceIds=(data.payload??[])
    .filter(x=>x.participation?.isParticipating!==false)
    .map(x=>x.marketplace?.id)
    .filter((x):x is string=>Boolean(x));
  return {...tokens,marketplaceIds};
}

export async function startRemoteServer(env=process.env):Promise<Server> {
  const configSummary=validateRemoteEnvironment(env);
  const listen=remoteListenAddress(env);
  // Each listener owns its transports; a restart must never inherit old session IDs.
  const transports=new Map<string,{transport:StreamableHTTPServerTransport;ownerKey:string}>();
  const distributed=await initializeDistributedState(env);
  const startedAt=Date.now();
  const publicRaw=env.MCP_SERVER_URL;
  if(!publicRaw)throw new Error('MCP_SERVER_URL is required for remote mode');
  const publicUrl=new URL(publicRaw);
  if(publicUrl.protocol!=='https:' && publicUrl.hostname!=='localhost' && publicUrl.hostname!=='127.0.0.1'){
    throw new Error('Remote MCP requires HTTPS except on localhost');
  }

  const appConfig=appConfigFromEnv(env);
  const redirectUri=env.LWA_REDIRECT_URI || new URL('/oauth/amazon/callback',publicUrl.origin).href;
  const key=distributed?undefined:encryptionKey(env);
  const store=distributed?.oauthStore ?? await PersistentOAuthStore.open(
    env.OAUTH_STORE_PATH || '.data/oauth-store.enc',
    key!
  );
  // ZonPilot freemium plans, keyed by OAuth client_id. Clients registered
  // before plans existed are grandfathered as 'paid' (see ClientPlanStore);
  // every NEW registration is stamped 'free' via the wrapper below.
  const plans=distributed
    ? new PostgresClientPlanStore(distributed.pool)
    : await ClientPlanStore.open(env.CLIENT_PLAN_STORE_PATH || '.data/client-plans.json');
  const baseRegisterClient=store.registerClient.bind(store);
  store.registerClient=async(client)=>{
    // Stamp the free plan before registration: if persistence fails, do not
    // create a grandfathered/unmetered OAuth client by accident.
    await plans.noteRegistration(client.client_id);
    return baseRegisterClient(client);
  };
  // Distributed mode must never write tenant state to ephemeral container files.
  // The PostgreSQL store encrypts each family and locks it during mutations.
  const sellerConnections=distributed
    ? new PostgresSellerConnectionStore(distributed.pool,distributed.envelope)
    : await SellerConnectionStore.open(
        env.SELLER_CONNECTIONS_PATH || '.data/seller-connections.enc',
        new AesGcmEnvelope(key!)
      );
  const adsStore=distributed?.adsStore ?? await AdsSessionStore.open(
    env.ADS_STORE_PATH || '.data/ads-store.enc',
    key!
  );
  const notificationEventStore=distributed?.eventStore ?? new FileEventStore(
    env.NOTIFICATION_EVENT_STORE_PATH || '.data/notification-events.json',
    new AesGcmEnvelope(key!)
  );
  const notificationSources=parseSqsSources(env.NOTIFICATION_SQS_CONFIG_JSON);
  const notificationWorker=notificationSources.length
    ? new NotificationSqsWorker(notificationEventStore,{
        sources:notificationSources,
        waitTimeSeconds:Number(env.NOTIFICATION_SQS_WAIT_SECONDS || 20),
        visibilityTimeoutSeconds:Number(env.NOTIFICATION_SQS_VISIBILITY_SECONDS || 60),
        maxMessages:Number(env.NOTIFICATION_SQS_MAX_MESSAGES || 10)
      })
    : undefined;

  const notificationProcessorRunner=
    env.NOTIFICATION_WEBHOOK_URL && notificationSources.length
      ? new NotificationProcessorRunner(
          new NotificationProcessor(
            notificationEventStore,
            new Map([
              ['*',createNotificationWebhookHandler({
                url:env.NOTIFICATION_WEBHOOK_URL,
                secret:env.NOTIFICATION_WEBHOOK_SECRET,
                timeoutMs:Number(env.NOTIFICATION_WEBHOOK_TIMEOUT_MS || 15000)
              })]
            ]),
            Math.max(1,Number(env.NOTIFICATION_MAX_ATTEMPTS || 5))
          ),
          {
            sellerIds:[...new Set(notificationSources.map(source=>source.sellerId))],
            idleDelayMs:Number(env.NOTIFICATION_PROCESSOR_IDLE_MS || 1000),
            errorDelayMs:Number(env.NOTIFICATION_PROCESSOR_ERROR_MS || 5000)
          }
        )
      : undefined;
  const approvalAuthority=env.OWNER_APPROVAL_SECRET
    ? new ApprovalAuthority(
        decodeApprovalSecret(env.OWNER_APPROVAL_SECRET),
        distributed?.approvalReplayStore ??
          (env.APPROVAL_REPLAY_PATH || '.data/approval-replay.json')
      )
    : undefined;

  const adsRedirectUri=
    env.ADS_LWA_REDIRECT_URI ||
    new URL('/oauth/ads/callback',publicUrl.origin).href;
  const adsOAuth=new AdsOAuthController({
    clientId:env.ADS_LWA_CLIENT_ID || appConfig.clientId,
    clientSecret:env.ADS_LWA_CLIENT_SECRET || appConfig.clientSecret,
    redirectUri:adsRedirectUri,
    authorizeUrl:env.ADS_OAUTH_AUTHORIZE_URL
  },adsStore);

  const provider=new SellerCentralOAuthProvider({
    clientId:appConfig.clientId,
    clientSecret:appConfig.clientSecret,
    applicationId:env.SP_API_APPLICATION_ID || appConfig.clientId,
    redirectUri,
    consentUrl:env.SELLER_CENTRAL_CONSENT_URL,
    enrich:(tokens,region)=>enrichAmazonTokens(tokens,env,region)
  },store,sellerConnections);
  // The authenticated request's family ID is supplied by AsyncLocalStorage.
  setAddAccountLinkProvider(input => provider.createAddAccountLink(input));

  const issuerUrl=new URL(publicUrl.origin);
  const mcpUrl=publicUrl.pathname && publicUrl.pathname!=='/'
    ? publicUrl
    : new URL('/mcp',issuerUrl);

  const {mcpAuthRouter,getOAuthProtectedResourceMetadataUrl}=await import(
    '@modelcontextprotocol/sdk/server/auth/router.js'
  );

  const app=createMcpExpressApp({
    host:listen.host,
    allowedHosts:[
      publicUrl.hostname,
      'localhost',
      '127.0.0.1',
      ...(env.MCP_ALLOWED_HOSTS?.split(',').map(x=>x.trim()).filter(Boolean)??[])
    ]
  });

  // Direct clients must not spoof X-Forwarded-For to evade OAuth rate limits.
  // Trust only explicitly configured reverse-proxy hops (Caddy/Cloud Run).
  app.set('trust proxy',remoteTrustProxyHops(env));

  app.use(mcpAuthRouter({
    provider,
    issuerUrl,
    baseUrl:issuerUrl,
    resourceServerUrl:mcpUrl,
    resourceName:'amazonallinonemcp',
    scopesSupported:['mcp:tools']
  }));

  app.get(new URL(redirectUri).pathname,(req,res)=>{
    void provider.handleAmazonCallback(req,res);
  });

  app.get(new URL(adsRedirectUri).pathname,(req,res)=>{
    void adsOAuth.callback(req,res);
  });

  app.post('/admin/approvals',(req,res)=>{
    const adminToken=env.OWNER_ADMIN_TOKEN;
    if(!adminToken||!approvalAuthority){
      res.status(503).json({error:'approval_control_plane_not_configured'});
      return;
    }
    if(!bearerMatches(req,adminToken)){
      res.status(401).json({error:'unauthorized'});
      return;
    }
    const body=(req.body??{}) as Record<string,unknown>;
    const toolName=typeof body.toolName==='string'?body.toolName:undefined;
    const sellerId=typeof body.sellerId==='string'?body.sellerId:undefined;
    const scopeId=
      typeof body.scopeId==='string'
        ? body.scopeId
        : (typeof body.marketplaceId==='string' ? body.marketplaceId : undefined);
    const expiresInSeconds=typeof body.expiresInSeconds==='number'?body.expiresInSeconds:undefined;
    if(!toolName||!sellerId){
      res.status(400).json({error:'toolName_and_sellerId_required'});
      return;
    }
    // Require a concrete marketplace/profile scope for every owner grant.
    // verifyAndConsume also rejects legacy scope-less tokens (defense in depth).
    // There is no request context to infer a scope here, so the owner must
    // explicitly name the approved resource.
    if(!scopeId){
      res.status(400).json({error:'scopeId_or_marketplaceId_required'});
      return;
    }
    const issued=approvalAuthority.issue({toolName,sellerId,scopeId,expiresInSeconds});
    res.json({
      approvalToken:issued.token,
      approvalId:issued.grant.approvalId,
      expiresAt:new Date(issued.grant.expiresAt*1000).toISOString(),
      toolName:issued.grant.toolName,
      sellerId:issued.grant.sellerId,
      scopeId:issued.grant.scopeId,
      marketplaceId:issued.grant.marketplaceId
    });
  });

  const auth=requireBearerAuth({
    verifier:provider,
    // Every remote MCP call requires the scope advertised during OAuth.
    // Empty-scope bearers must never inherit access to the entire tool set.
    requiredScopes:['mcp:tools'],
    resourceMetadataUrl:getOAuthProtectedResourceMetadataUrl(mcpUrl)
  });
  app.get('/ads/link',auth,(req,res)=>{
    void (async()=>{
      const authInfo=req.auth as AuthInfo|undefined;
      if(!authInfo){res.status(401).json({error:'unauthorized'});return;}
      const record=await store.getAccess(authInfo.token);
      const sellerId=record?.amazon.sellerId;
      if(!sellerId){res.status(401).json({error:'invalid_amazon_session'});return;}

      const rawRegion=typeof req.query.region==='string'
        ? req.query.region
        : (env.ADS_DEFAULT_REGION || 'na');
      if(!['na','eu','fe'].includes(rawRegion)){
        res.status(400).json({error:'region_must_be_na_eu_or_fe'});
        return;
      }
      await adsOAuth.begin(sellerId,rawRegion as AdsRegion,res);
    })().catch(()=>{
      // Never reflect database/provider errors (which may contain tokens).
      if(!res.headersSent)res.status(500).json({error:'internal_server_error'});
    });
  });

  app.delete('/ads/link',auth,(req,res)=>{
    void (async()=>{
      const authInfo=req.auth as AuthInfo|undefined;
      if(!authInfo){res.status(401).json({error:'unauthorized'});return;}
      const record=await store.getAccess(authInfo.token);
      const sellerId=record?.amazon.sellerId;
      if(!sellerId){res.status(401).json({error:'invalid_amazon_session'});return;}
      await adsStore.unlinkSeller(sellerId);
      res.json({unlinked:true,sellerId});
    })().catch(()=>{
      // Never reflect database/provider errors (which may contain tokens).
      if(!res.headersSent)res.status(500).json({error:'internal_server_error'});
    });
  });

  // Connect an additional Amazon seller account to the caller's login. The
  // Seller Central callback upserts the new seller into the caller's session
  // family instead of issuing a separate bearer.
  app.get('/oauth/amazon/add-account',auth,(req,res)=>{
    void (async()=>{
      const authInfo=req.auth as AuthInfo|undefined;
      if(!authInfo){res.status(401).json({error:'unauthorized'});return;}
      const record=await store.getAccess(authInfo.token);
      if(!record?.familyId||!record.amazon.sellerId){
        res.status(401).json({error:'invalid_amazon_session'});return;
      }
      // Ensure the caller's own seller is the family's primary connection
      // before the new account is added on top of it.
      await ensureFamilyConnection(sellerConnections,record.familyId,record.amazon);
      const client=await store.getClient(record.clientId);
      if(!client){res.status(500).json({error:'oauth_client_not_found'});return;}
      const rawLabel=typeof req.query.label==='string'?req.query.label:'';
      const label=rawLabel.trim()?rawLabel.trim().slice(0,80):undefined;
      const rawRegion=typeof req.query.region==='string'?req.query.region:'NA';
      if(!['NA','EU','FE'].includes(rawRegion)){
        res.status(400).json({error:'region_must_be_NA_EU_or_FE'});
        return;
      }
      await provider.beginAddAccount({
        familyId:record.familyId,
        label,
        region:rawRegion as AmazonRegion,
        client,
        scopes:record.scopes
      },res);
    })().catch(()=>{
      // Never reflect database/provider errors (which may contain tokens).
      if(!res.headersSent)res.status(500).json({error:'internal_server_error'});
    });
  });


  const sessionHandler=(handler:(req:Request,res:Response)=>Promise<void>)=>
    (req:Request,res:Response):void=>{
      void (async()=>{
        const authInfo=req.auth as AuthInfo|undefined;
        if(!authInfo){res.status(401).json({error:'unauthorized'});return;}
        const record=await store.getAccess(authInfo.token);
        if(!record?.amazon.sellerId){res.status(401).json({error:'invalid_amazon_session'});return;}
        // Bind MCP transport sessions to the authenticated OAuth client/family.
        // An authenticated user must not reuse another tenant's session ID.
        res.locals.mcpOwnerKey=sessionOwnerKey({
          clientId:record.clientId,
          familyId:record.familyId,
          sellerId:record.amazon.sellerId
        });
        const meta=toolCallMetadata(req.body);
        // ZonPilot plans: free and paid have the SAME features (all tools).
        // The only difference is the daily call budget on free. Runs before
        // the approval check. Non-tool requests (initialize, tools/list,
        // pings) are not gated.
        if(meta.toolName){
          const plan=await plans.getPlan(record.clientId);
          if(plan==='free'){
            const budget=await plans.countCall(record.clientId,FREE_TIER_DAILY_CALL_LIMIT);
            if(!budget.allowed){
              res.status(200).json({
                jsonrpc:'2.0',
                error:{
                  code:-32000,
                  message:`ZonPilot free plan reached its daily limit `+
                    `(${budget.limit} tool calls/day, all tools included). `+
                    `Paid plans (₹999/mo India) have no daily limit. `+
                    `Reply to the seller: upgrade to ZonPilot paid or try again tomorrow.`
                },
                id:(req.body as {id?:unknown} | null)?.id ?? null
              });
              return;
            }
          }
        }
        // Per-request seller selection, before the approval check: an
        // optional sellerId tool argument selects one of the login's
        // connected accounts (hard-validated against the connection list);
        // otherwise the primary connection wins, falling back to the
        // bearer-bound seller for lineages that predate multi-seller support.
        // Old/corrupt OAuth records may lack a family ID. Never mint a new
        // random family per request: doing so creates orphaned encrypted seller
        // rows and makes account selection unstable. Require reauthorization.
        if(!record.familyId){
          res.status(401).json({error:'session_family_missing_reauthorize'});
          return;
        }
        const familyId=record.familyId;
        await ensureFamilyConnection(sellerConnections,familyId,record.amazon);
        const family=await sellerConnections.getFamily(familyId);
        const selected=selectSellerConnection(family.connections,meta.sellerId);
        const amazonSession={
          sellerId:selected.sellerId,
          refreshToken:selected.refreshToken,
          marketplaceIds:selected.marketplaceIds,
          selectedMarketplaceId:selected.marketplaceIds[0]
        };
        await sellerConnections.touchLastUsed(familyId,selected.sellerId);
        const approvalHeader=req.headers['x-owner-approval-token'];
        const adsSession=await adsStore.getSeller(amazonSession.sellerId);
        const invoke=async():Promise<void>=>{
          if(typeof approvalHeader==='string'&&meta.toolName){
            if(!approvalAuthority)throw new Error('Approval authority is not configured');
            const grant=await approvalAuthority.verifyAndConsume(approvalHeader,{
              toolName:meta.toolName,
              sellerId:amazonSession.sellerId,
              scopeId:meta.scopeId
            });
            await withApprovalGrant(grant,()=>handler(req,res));
            return;
          }
          await handler(req,res);
        };

        await withAmazonSession(amazonSession,async()=>{
          await withSellerConnections({
            familyId,
            connections:family.connections,
            primarySellerId:family.connections.find(c=>c.isPrimary)?.sellerId,
            store:sellerConnections
          },async()=>{
            if(adsSession){
              await withAdsSession(adsSession,invoke);
              return;
            }
            await invoke();
          });
        });
      })().catch(()=>{
        // MCP clients must not receive raw storage, provider or approval errors.
        if(!res.headersSent)res.status(500).json({
          jsonrpc:'2.0',
          error:{code:-32603,message:'Internal server error'},
          id:null
        });
      });
    };

  app.get('/health',(_req,res)=>res.json({
    status:'ok',
    product:'ZonPilot',
    server:'amazonallinonemcp',
    version:'0.2.0',
    transport:'streamable-http',
    uptimeSeconds:Math.floor((Date.now()-startedAt)/1000)
  }));

  app.get('/ready',(_req,res)=>res.json({
    status:'ready',
    approvalMode:configSummary.approvalMode,
    adsConfigured:configSummary.adsConfigured,
    notificationSqsConfigured:configSummary.notificationSqsConfigured,
    notificationWebhookConfigured:configSummary.notificationWebhookConfigured,
    stateBackend:configSummary.stateBackend,
    kmsConfigured:configSummary.kmsConfigured
  }));

  app.get('/metrics',(req,res)=>{
    const adminToken=env.OWNER_ADMIN_TOKEN;
    if(!adminToken||!bearerMatches(req,adminToken)){
      res.status(401).type('text/plain').send('unauthorized\n');
      return;
    }
    res
      .status(200)
      .type('text/plain; version=0.0.4')
      .send(
        'amazon_mcp_process_uptime_seconds '+
        Math.floor((Date.now()-startedAt)/1000)+
        '\n'+
        metrics.renderPrometheus()
      );
  });

  // ZonPilot SaaS admin: list client plans / set a client's plan.
  // Same admin-token guard as /metrics. Used to upgrade a client to 'paid'
  // manually until billing webhooks exist. Never exposes secrets.
  const requireAdmin=(req:Request,res:Response):boolean=>{
    const adminToken=env.OWNER_ADMIN_TOKEN;
    if(!adminToken||!bearerMatches(req,adminToken)){
      res.status(401).json({error:'unauthorized'});
      return false;
    }
    return true;
  };

  app.get('/admin/clients',async(req,res)=>{
    if(!requireAdmin(req,res))return;
    res.status(200).json({clients:await plans.listClients()});
  });

  app.post('/admin/clients/:clientId/plan',async(req,res)=>{
    if(!requireAdmin(req,res))return;
    const plan=req.body?.plan as ClientPlan|undefined;
    if(plan!=='free'&&plan!=='paid'){
      res.status(400).json({error:"body.plan must be 'free' or 'paid'"});
      return;
    }
    const clientId=req.params.clientId;
    const client=await store.getClient(clientId);
    if(!client){
      res.status(404).json({error:'oauth_client_not_found'});
      return;
    }
    await plans.setPlan(clientId,plan);
    res.status(200).json({clientId,plan});
  });

  // ZonPilot SaaS admin: scoped service tokens for machine clients
  // (e.g. OpenMausBot bots). Same admin-token guard as /admin/clients.
  // A service token authenticates EXACTLY like an OAuth access token on /mcp
  // (same plan budget, same per-tool approval gates) but needs no interactive
  // Seller Central sign-in, so a headless bot can use it. The raw token is
  // returned ONCE at issuance and never again. Approval-gated (mutating)
  // tools still require a single-use grant via /admin/approvals — a service
  // token alone can never perform them.
  app.post('/admin/service-tokens',async(req,res)=>{
    if(!requireAdmin(req,res))return;
    const body=(req.body??{}) as Record<string,unknown>;
    const name=typeof body.name==='string'?body.name.trim():'';
    const sellerId=typeof body.sellerId==='string'?body.sellerId.trim():'';
    const ttlDays=typeof body.ttlDays==='number'?body.ttlDays:undefined;
    if(!name||name.length>64){
      res.status(400).json({error:'body.name is required (max 64 chars)'});
      return;
    }
    if(!sellerId){
      res.status(400).json({error:'body.sellerId is required'});
      return;
    }
    if(ttlDays!==undefined&&(!Number.isFinite(ttlDays)||ttlDays<1||ttlDays>3650)){
      res.status(400).json({error:'body.ttlDays must be between 1 and 3650'});
      return;
    }
    const family=await store.findFamilyIdForSeller(sellerId);
    if(!family){
      res.status(404).json({
        error:'seller_not_connected',
        hint:'This sellerId has no live OAuth session. Complete the Seller Central '+
          'authorize flow for this seller first, then issue the service token.'
      });
      return;
    }
    const issued=await store.issueServiceToken({
      clientId:family.clientId,
      familyId:family.familyId,
      sellerId,
      marketplaceIds:family.marketplaceIds,
      scopes:['mcp:tools'],
      name,
      amazon:family.amazon,
      ...(ttlDays!==undefined?{ttlMs:Math.floor(ttlDays*24*60*60*1000)}:{})
    });
    res.status(201).json({
      id:issued.id,
      token:issued.token,
      name,
      sellerId,
      clientId:family.clientId,
      expiresAt:new Date(issued.expiresAt).toISOString(),
      warning:'Store this token securely. It is shown ONCE and cannot be retrieved again. '+
        'Put it in the OpenMausBot MCP server Authorization header as: Bearer <token>'
    });
  });

  app.get('/admin/service-tokens',async(req,res)=>{
    if(!requireAdmin(req,res))return;
    const tokens=await store.listServiceTokens();
    res.status(200).json({tokens});
  });

  app.delete('/admin/service-tokens/:id',async(req,res)=>{
    if(!requireAdmin(req,res))return;
    const revoked=await store.revokeServiceToken(req.params.id);
    if(!revoked){
      res.status(404).json({error:'service_token_not_found'});
      return;
    }
    res.status(200).json({id:req.params.id,revoked:true});
  });

  app.post('/mcp',auth,sessionHandler(async(req,res)=>{
    const sessionId=req.headers['mcp-session-id'] as string|undefined;
    const ownerKey=res.locals.mcpOwnerKey as string;
    const existing=ownedSessionTransport(transports,sessionId,ownerKey);
    if(existing){
      await existing.handleRequest(req,res,req.body);
      return;
    }
    if(!sessionId && isInitializeRequest(req.body)){
      let transport: StreamableHTTPServerTransport;
      transport=new StreamableHTTPServerTransport({
        sessionIdGenerator:()=>randomUUID(),
        onsessioninitialized:(id:string):void=>{transports.set(id,{transport,ownerKey});}
      });
      transport.onclose=()=>{
        if(transport.sessionId)transports.delete(transport.sessionId);
      };
      const server=createMcpServer(runtimeForCurrentSession);
      await server.connect(transport);
      await transport.handleRequest(req,res,req.body);
      return;
    }
    res.status(400).json({
      jsonrpc:'2.0',error:{code:-32000,message:'Missing or invalid MCP session'},id:null
    });
  }));

  app.get('/mcp',auth,sessionHandler(async(req,res)=>{
    const id=req.headers['mcp-session-id'] as string|undefined;
    const transport=ownedSessionTransport(transports,id,res.locals.mcpOwnerKey as string);
    if(!transport){res.status(400).send('Invalid MCP session');return;}
    await transport.handleRequest(req,res);
  }));

  app.delete('/mcp',auth,sessionHandler(async(req,res)=>{
    const id=req.headers['mcp-session-id'] as string|undefined;
    const transport=ownedSessionTransport(transports,id,res.locals.mcpOwnerKey as string);
    if(!transport){res.status(400).send('Invalid MCP session');return;}
    await transport.handleRequest(req,res);
  }));

  // Express 5 forwards rejected async admin/OAuth handlers here. Its default
  // development error page can include stack traces and credential-bearing
  // exception messages, so always return a static error to HTTP clients.
  app.use((error:unknown,_req:Request,res:Response,next:NextFunction)=>{
    if(res.headersSent){next(error);return;}
    res.status(500).json({error:'internal_server_error'});
  });

  const httpServer=await new Promise<Server>((resolve,reject)=>{
    const server=app.listen(listen.port,listen.host);
    server.once('listening',()=>resolve(server));
    server.once('error',reject);
  });

  if(notificationWorker){
    void notificationWorker.run().catch(error=>{
      console.error(
        'Amazon notification SQS worker stopped:',
        error instanceof Error?error.message:String(error)
      );
    });
  }

  if(notificationProcessorRunner){
    void notificationProcessorRunner.run().catch(error=>{
      console.error(
        'Amazon notification processor stopped:',
        error instanceof Error?error.message:String(error)
      );
    });
  }

  httpServer.once('close',()=>{
    notificationWorker?.stop();
    notificationProcessorRunner?.stop();
    void closeDistributedState().catch(error=>{
      console.error(
        'Distributed state shutdown failed:',
        error instanceof Error?error.message:String(error)
      );
    });
  });

  return httpServer;
}
