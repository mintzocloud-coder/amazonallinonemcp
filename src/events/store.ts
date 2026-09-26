import { mkdir, readFile, rename, writeFile } from 'node:fs/promises';
import { dirname } from 'node:path';
import type { NotificationEnvelope } from '../domains/notifications.js';

export type EventStatus='pending'|'processing'|'succeeded'|'failed'|'dead-letter';

export interface NotificationEventRecord {
  id:string;
  sellerId:string;
  source:'sqs'|'manual';
  sourceMessageId?:string;
  event:NotificationEnvelope;
  status:EventStatus;
  attempts:number;
  lastError?:string;
  receivedAt:string;
  updatedAt:string;
  nextAttemptAt?:string;
}

interface Snapshot {
  events:Record<string,NotificationEventRecord>;
  order:string[];
}

export class FileEventStore {
  private loaded=false;
  private state:Snapshot={events:{},order:[]};
  private writeChain:Promise<void>=Promise.resolve();

  constructor(private readonly filePath:string) {}

  async putIfAbsent(record:NotificationEventRecord):Promise<{created:boolean;record:NotificationEventRecord}> {
    await this.load();
    const existing=this.state.events[record.id];
    if(existing)return {created:false,record:existing};
    this.state.events[record.id]=record;
    this.state.order.push(record.id);
    await this.flush();
    return {created:true,record};
  }

  async get(id:string,sellerId?:string):Promise<NotificationEventRecord|undefined> {
    await this.load();
    const record=this.state.events[id];
    if(!record)return undefined;
    if(sellerId&&record.sellerId!==sellerId)return undefined;
    return record;
  }

  async list(
    sellerId:string,
    input:{status?:EventStatus;limit?:number;after?:string}={}
  ):Promise<NotificationEventRecord[]> {
    await this.load();
    const limit=Math.min(Math.max(input.limit??100,1),500);
    const start=input.after?Math.max(0,this.state.order.indexOf(input.after)+1):0;
    const out:NotificationEventRecord[]=[];
    for(let i=start;i<this.state.order.length&&out.length<limit;i++){
      const record=this.state.events[this.state.order[i]];
      if(!record||record.sellerId!==sellerId)continue;
      if(input.status&&record.status!==input.status)continue;
      out.push(record);
    }
    return out;
  }

  async mark(
    id:string,
    sellerId:string,
    patch:Partial<Pick<NotificationEventRecord,'status'|'attempts'|'lastError'|'nextAttemptAt'>>
  ):Promise<NotificationEventRecord> {
    await this.load();
    const current=this.state.events[id];
    if(!current||current.sellerId!==sellerId)throw new Error('Notification event not found');
    const next:NotificationEventRecord={
      ...current,
      ...patch,
      id:current.id,
      sellerId:current.sellerId,
      updatedAt:new Date().toISOString()
    };
    this.state.events[id]=next;
    await this.flush();
    return next;
  }

  async nextPending(
    sellerId:string,
    now=new Date()
  ):Promise<NotificationEventRecord|undefined> {
    await this.load();
    for(const id of this.state.order){
      const record=this.state.events[id];
      if(!record||record.sellerId!==sellerId)continue;
      if(record.status!=='pending'&&record.status!=='failed')continue;
      if(record.nextAttemptAt&&new Date(record.nextAttemptAt)>now)continue;
      return record;
    }
    return undefined;
  }

  private async load():Promise<void> {
    if(this.loaded)return;
    this.loaded=true;
    try{
      const raw=await readFile(this.filePath,'utf8');
      this.state=JSON.parse(raw) as Snapshot;
    }catch(error){
      if((error as NodeJS.ErrnoException).code!=='ENOENT')throw error;
    }
  }

  private flush():Promise<void> {
    this.writeChain=this.writeChain.then(async()=>{
      await mkdir(dirname(this.filePath),{recursive:true});
      const temp=`${this.filePath}.tmp`;
      await writeFile(temp,JSON.stringify(this.state),{encoding:'utf8',mode:0o600});
      await rename(temp,this.filePath);
    });
    return this.writeChain;
  }
}
