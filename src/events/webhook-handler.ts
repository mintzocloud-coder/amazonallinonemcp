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
  if(
    target.protocol!=='https:' &&
    target.hostname!=='localhost' &&
    target.hostname!=='127.0.0.1'
  ){
    throw new Error(
      'Notification webhook URL must use HTTPS except on localhost'
    );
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
        signal:controller.signal
      });
      if(!response.ok){
        const text=await response.text();
        throw new Error(
          'Notification webhook returned '+
          response.status+
          ': '+
          text.slice(0,500)
        );
      }
    }finally{
      clearTimeout(timer);
    }
  };
}
