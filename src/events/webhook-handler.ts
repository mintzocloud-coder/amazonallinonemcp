import { createHmac } from 'node:crypto';
import type { NotificationEventRecord } from './store.js';
import type { NotificationHandler } from './processor.js';
import { redact } from '../core/redaction.js';

export interface NotificationWebhookConfig {
  url:string;
  secret?:string;
  timeoutMs?:number;
}

export function createNotificationWebhookHandler(
  config:NotificationWebhookConfig
):NotificationHandler {
  const target=new URL(config.url);
  // Never permit a non-HTTP scheme or remote plaintext delivery. Even
  // localhost must explicitly use HTTP rather than an arbitrary URL scheme.
  const localHttp=target.protocol==='http:' && (
    target.hostname==='localhost' || target.hostname==='127.0.0.1'
  );
  if(target.protocol!=='https:' && !localHttp){
    throw new Error(
      'Notification webhook URL must use HTTPS except HTTP on localhost'
    );
  }
  if(target.username || target.password){
    throw new Error('Notification webhook URL must not include credentials');
  }

  return async(record:NotificationEventRecord):Promise<void>=>{
    const body=JSON.stringify({
      id:record.id,
      sellerId:record.sellerId,
      notificationType:record.event.notificationType,
      notificationVersion:record.event.notificationVersion,
      payloadVersion:record.event.payloadVersion,
      eventTime:record.event.eventTime,
      payload:redact(record.event.payload),
      receivedAt:record.receivedAt,
      attempt:record.attempts+1
    });

    const headers:Record<string,string>={
      'content-type':'application/json',
      'user-agent':'amazonallinonemcp-events/0.2.0'
    };

    if(config.secret){
      const signature=createHmac('sha256',config.secret)
        .update(body)
        .digest('hex');
      headers['x-amazonallinonemcp-signature']='sha256='+signature;
    }

    const controller=new AbortController();
    const timer=setTimeout(
      ()=>controller.abort(),
      Math.max(config.timeoutMs??15_000,1000)
    );

    try{
      const response=await fetch(target,{
        method:'POST',
        headers,
        body,
        signal:controller.signal,
        // Do not forward redacted seller events or HMAC signatures to an
        // arbitrary redirect destination (including private network hosts).
        redirect:'error'
      });
      if(!response.ok){
        // Webhook response bodies are untrusted and can contain secrets/PII.
        // The processor persists error messages, so record status only.
        throw new Error('Notification webhook returned HTTP '+response.status);
      }
    }finally{
      clearTimeout(timer);
    }
  };
}
