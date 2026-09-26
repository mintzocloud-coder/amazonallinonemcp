import { z } from 'zod';
import { decodeApprovalSecret } from '../security/approval.js';

const remoteSchema=z.object({
  MCP_SERVER_URL:z.string().url(),
  LWA_CLIENT_ID:z.string().min(1),
  LWA_CLIENT_SECRET:z.string().min(1),
  TOKEN_ENCRYPTION_KEY:z.string().min(1),
  APPROVAL_MODE:z.enum(['runtime']).default('runtime'),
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
  approvalMode:'runtime';
  adsConfigured:boolean;
  notificationWebhookConfigured:boolean;
  notificationSqsConfigured:boolean;
}

function validateEncryptionKey(raw:string):void {
  if(/^[0-9a-f]{64}$/i.test(raw))return;
  const decoded=Buffer.from(raw,'base64');
  if(decoded.length===32)return;
  throw new Error(
    'TOKEN_ENCRYPTION_KEY must be exactly 32 bytes encoded as 64 hex chars or base64'
  );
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

  validateEncryptionKey(result.data.TOKEN_ENCRYPTION_KEY);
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
    approvalMode:'runtime',
    adsConfigured:Boolean(
      result.data.ADS_LWA_CLIENT_ID && result.data.ADS_LWA_CLIENT_SECRET
    ),
    notificationWebhookConfigured:Boolean(
      result.data.NOTIFICATION_WEBHOOK_URL
    ),
    notificationSqsConfigured:Boolean(env.NOTIFICATION_SQS_CONFIG_JSON)
  };
}
