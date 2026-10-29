import { z } from 'zod';
import { decodeApprovalSecret } from '../security/approval.js';

const remoteSchema=z.object({
  MCP_SERVER_URL:z.string().url(),
  LWA_CLIENT_ID:z.string().min(1),
  LWA_CLIENT_SECRET:z.string().min(1),
  TOKEN_ENCRYPTION_KEY:z.string().min(1).optional(),
  STATE_BACKEND:z.enum(['file','distributed']).default('file'),
  POSTGRES_URL:z.string().min(1).optional(),
  REDIS_URL:z.string().min(1).optional(),
  STATE_KMS_KEY_ID:z.string().min(1).optional(),
  STATE_KMS_REGION:z.string().min(1).optional(),
  POSTGRES_POOL_MAX:z.string().regex(/^\d+$/).optional(),
  POSTGRES_SSL:z.enum(['true','false']).optional(),
  POSTGRES_SSL_REJECT_UNAUTHORIZED:z.enum(['true','false']).optional(),
  APPROVAL_MODE:z.enum(['runtime','legacy-boolean']).default('runtime'),
  OWNER_APPROVAL_SECRET:z.string().min(1),
  OWNER_ADMIN_TOKEN:z.string().min(32),
  MCP_HTTP_HOST:z.string().optional(),
  MCP_HTTP_PORT:z.string().regex(/^\d+$/).optional(),
  ADS_LWA_CLIENT_ID:z.string().optional(),
  ADS_LWA_CLIENT_SECRET:z.string().optional(),
  NOTIFICATION_WEBHOOK_URL:z.string().url().optional()
});

export interface RemoteConfigSummary {
  serverUrl:string;
  approvalMode:'runtime'|'legacy-boolean';
  adsConfigured:boolean;
  notificationWebhookConfigured:boolean;
  notificationSqsConfigured:boolean;
  stateBackend:'file'|'distributed';
  kmsConfigured:boolean;
}

function validateEncryptionKey(raw:string):void {
  if(/^[0-9a-f]{64}$/i.test(raw))return;
  const decoded=Buffer.from(raw,'base64');
  if(decoded.length===32)return;
  throw new Error(
    'TOKEN_ENCRYPTION_KEY must be exactly 32 bytes encoded as 64 hex chars or base64'
  );
}

/**
 * Cloud Run injects PORT and requires a non-loopback listener. The platform's
 * PORT takes precedence over an inherited MCP_HTTP_PORT setting.
 * Local and single-host deployments retain their existing defaults.
 */
export function remoteListenAddress(
  env: NodeJS.ProcessEnv
): { host: string; port: number } {
  const cloudRun = Boolean(env.K_SERVICE);
  const host = env.MCP_HTTP_HOST || (cloudRun ? '0.0.0.0' : '127.0.0.1');
  const portRaw = cloudRun
    ? (env.PORT || env.MCP_HTTP_PORT || '8080')
    : (env.MCP_HTTP_PORT || env.PORT || '3000');
  const port = Number(portRaw);
  if (!Number.isInteger(port) || port < 0 || port > 65535) {
    throw new Error('Invalid MCP HTTP listen port');
  }
  if (cloudRun && ['localhost', '127.0.0.1', '::1'].includes(host)) {
    throw new Error('Cloud Run requires a non-loopback MCP_HTTP_HOST');
  }
  return { host, port };
}

/**
 * Only trust X-Forwarded-* headers when the operator explicitly configures
 * the number of trusted reverse-proxy hops. Direct clients must not be able
 * to spoof their source IP to evade OAuth rate limiting.
 */
export function remoteTrustProxyHops(env: NodeJS.ProcessEnv): number {
  const raw = env.MCP_TRUST_PROXY_HOPS;
  if (raw === undefined || raw === '') return 0;
  if (!/^(0|[1-9][0-9]?)$/.test(raw) || Number(raw) > 5) {
    throw new Error('MCP_TRUST_PROXY_HOPS must be an integer from 0 to 5');
  }
  return Number(raw);
}

export function validateRemoteEnvironment(
  env:NodeJS.ProcessEnv
):RemoteConfigSummary {
  const result=remoteSchema.safeParse(env);

  if(!result.success){
    const issues=result.error.issues
      .map(issue=>issue.path.join('.')+': '+issue.message)
      .join('; ');
    throw new Error('Invalid remote production configuration: '+issues);
  }

  // Catch Cloud Run's unsupported loopback bind before provisioning state.
  remoteListenAddress(env);
  remoteTrustProxyHops(env);

  // Remote MCP may be reachable through a proxy even if it binds localhost.
  // Never allow boolean approved flags to replace one-time owner grants.
  if(result.data.APPROVAL_MODE!=='runtime'){
    throw new Error(
      'Invalid remote production configuration: APPROVAL_MODE must be runtime; '+
      'legacy-boolean is only supported in local unit tests'
    );
  }

  // Cloud Run instances have ephemeral filesystems. A file-backed OAuth/token
  // store can disappear on restart or diverge across replicas. Fail closed
  // rather than accepting an apparently healthy but non-durable deployment.
  if(env.K_SERVICE && result.data.STATE_BACKEND!=='distributed'){
    throw new Error(
      'Cloud Run requires STATE_BACKEND=distributed; file state is not durable'
    );
  }

  if(result.data.STATE_BACKEND==='distributed'){
    const missing=[
      ['POSTGRES_URL',result.data.POSTGRES_URL],
      ['REDIS_URL',result.data.REDIS_URL],
      ['STATE_KMS_KEY_ID',result.data.STATE_KMS_KEY_ID]
    ].filter(([,value])=>!value).map(([key])=>key);
    if(missing.length){
      throw new Error(
        'Distributed state requires '+missing.join(', ')
      );
    }
  }else{
    if(!result.data.TOKEN_ENCRYPTION_KEY){
      throw new Error('TOKEN_ENCRYPTION_KEY is required for file state');
    }
    validateEncryptionKey(result.data.TOKEN_ENCRYPTION_KEY);
  }
  decodeApprovalSecret(result.data.OWNER_APPROVAL_SECRET);

  const serverUrl=new URL(result.data.MCP_SERVER_URL);
  if(
    serverUrl.protocol!=='https:' &&
    serverUrl.hostname!=='localhost' &&
    serverUrl.hostname!=='127.0.0.1'
  ){
    throw new Error('MCP_SERVER_URL must use HTTPS outside localhost');
  }

  if(Boolean(result.data.ADS_LWA_CLIENT_ID)!==Boolean(result.data.ADS_LWA_CLIENT_SECRET)){
    throw new Error(
      'ADS_LWA_CLIENT_ID and ADS_LWA_CLIENT_SECRET must be configured together'
    );
  }

  if(result.data.NOTIFICATION_WEBHOOK_URL){
    const webhook=new URL(result.data.NOTIFICATION_WEBHOOK_URL);
    if(
      webhook.protocol!=='https:' &&
      webhook.hostname!=='localhost' &&
      webhook.hostname!=='127.0.0.1'
    ){
      throw new Error('NOTIFICATION_WEBHOOK_URL must use HTTPS outside localhost');
    }
  }

  if(env.NOTIFICATION_SQS_CONFIG_JSON){
    const parsed=JSON.parse(env.NOTIFICATION_SQS_CONFIG_JSON) as unknown;
    if(!Array.isArray(parsed)){
      throw new Error('NOTIFICATION_SQS_CONFIG_JSON must be a JSON array');
    }
  }

  return {
    serverUrl:result.data.MCP_SERVER_URL,
    approvalMode:result.data.APPROVAL_MODE,
    adsConfigured:Boolean(
      result.data.ADS_LWA_CLIENT_ID && result.data.ADS_LWA_CLIENT_SECRET
    ),
    notificationWebhookConfigured:Boolean(
      result.data.NOTIFICATION_WEBHOOK_URL
    ),
    notificationSqsConfigured:Boolean(env.NOTIFICATION_SQS_CONFIG_JSON),
    stateBackend:result.data.STATE_BACKEND,
    kmsConfigured:Boolean(result.data.STATE_KMS_KEY_ID)
  };
}
