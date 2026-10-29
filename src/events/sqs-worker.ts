import {
  DeleteMessageCommand,
  ReceiveMessageCommand,
  SQSClient
} from '@aws-sdk/client-sqs';
import { eventFingerprint, type NotificationEnvelope } from '../domains/notifications.js';
import type { NotificationEventRecord, NotificationEventStore } from './store.js';

export interface SqsNotificationSource {
  sellerId:string;
  queueUrl:string;
  region?:string;
}

export interface NotificationSqsWorkerConfig {
  sources:SqsNotificationSource[];
  waitTimeSeconds?:number;
  visibilityTimeoutSeconds?:number;
  maxMessages?:number;
}

function unwrapBody(raw:string):string {
  try{
    const parsed=JSON.parse(raw) as Record<string,unknown>;
    if(typeof parsed.Message==='string')return parsed.Message;
  }catch{}
  return raw;
}

export class NotificationSqsWorker {
  private stopped=false;
  private readonly clients=new Map<string,SQSClient>();

  constructor(
    private readonly store:NotificationEventStore,
    private readonly config:NotificationSqsWorkerConfig
  ) {}

  stop():void {
    this.stopped=true;
  }

  async run():Promise<void> {
    this.stopped=false;
    while(!this.stopped){
      for(const source of this.config.sources){
        if(this.stopped)break;
        await this.pollSource(source);
      }
    }
  }

  async pollOnce():Promise<number> {
    let count=0;
    for(const source of this.config.sources){
      count+=await this.pollSource(source);
    }
    return count;
  }

  private client(region?:string):SQSClient {
    const key=region??'default';
    let client=this.clients.get(key);
    if(!client){
      client=new SQSClient(region?{region}:{});
      this.clients.set(key,client);
    }
    return client;
  }

  private async pollSource(source:SqsNotificationSource):Promise<number> {
    const client=this.client(source.region);
    const response=await client.send(new ReceiveMessageCommand({
      QueueUrl:source.queueUrl,
      MaxNumberOfMessages:Math.min(Math.max(this.config.maxMessages??10,1),10),
      WaitTimeSeconds:Math.min(Math.max(this.config.waitTimeSeconds??20,0),20),
      VisibilityTimeout:Math.max(this.config.visibilityTimeoutSeconds??60,1)
    }));

    let persisted=0;
    for(const message of response.Messages??[]){
      if(!message.Body||!message.ReceiptHandle)continue;
      const raw=unwrapBody(message.Body);
      let event:NotificationEnvelope;
      try{
        event=JSON.parse(raw) as NotificationEnvelope;
      }catch{
        continue;
      }
      if(!event.notificationType||typeof event.notificationType!=='string')continue;

      // A shared event store keys records globally by ID. Identical payloads
      // from different sellers must never suppress each other's notifications.
      const id=eventFingerprint(JSON.stringify([source.sellerId,raw]));
      const now=new Date().toISOString();
      const record:NotificationEventRecord={
        id,
        sellerId:source.sellerId,
        source:'sqs',
        sourceMessageId:message.MessageId,
        event,
        status:'pending',
        attempts:0,
        receivedAt:now,
        updatedAt:now
      };

      await this.store.putIfAbsent(record);
      await client.send(new DeleteMessageCommand({
        QueueUrl:source.queueUrl,
        ReceiptHandle:message.ReceiptHandle
      }));
      persisted++;
    }
    return persisted;
  }
}

export function parseSqsSources(raw:string|undefined):SqsNotificationSource[] {
  if(!raw)return [];
  const parsed=JSON.parse(raw) as unknown;
  if(!Array.isArray(parsed))throw new Error('NOTIFICATION_SQS_CONFIG_JSON must be a JSON array');
  return parsed.map((value,index)=>{
    if(!value||typeof value!=='object')throw new Error(`Invalid notification source at index ${index}`);
    const source=value as Record<string,unknown>;
    if(typeof source.sellerId!=='string'||typeof source.queueUrl!=='string'){
      throw new Error(`Notification source ${index} requires sellerId and queueUrl`);
    }
    return {
      sellerId:source.sellerId,
      queueUrl:source.queueUrl,
      region:typeof source.region==='string'?source.region:undefined
    };
  });
}
