import { mkdir, readFile, rename, writeFile } from 'node:fs/promises';
import { dirname } from 'node:path';
import { withFileMutex } from '../core/file-mutex.js';
import type { AesGcmEnvelope } from '../security/encrypted-store.js';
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

export interface NotificationEventStore {
  putIfAbsent(
    record:NotificationEventRecord
  ):Promise<{created:boolean;record:NotificationEventRecord}>;
  get(
    id:string,
    sellerId?:string
  ):Promise<NotificationEventRecord|undefined>;
  list(
    sellerId:string,
    input:{status?:EventStatus;limit?:number;after?:string}
  ):Promise<NotificationEventRecord[]>;
  mark(
    id:string,
    sellerId:string,
    patch:Partial<
      Pick<
        NotificationEventRecord,
        'status'|'attempts'|'lastError'|'nextAttemptAt'
      >
    >
  ):Promise<NotificationEventRecord>;
  nextPending(
    sellerId:string,
    now?:Date
  ):Promise<NotificationEventRecord|undefined>;
  claimNext(
    sellerId:string,
    now?:Date
  ):Promise<NotificationEventRecord|undefined>;
}

interface Snapshot {
  events:Record<string,NotificationEventRecord>;
  order:string[];
}

const EMPTY:Snapshot={events:{},order:[]};

export class FileEventStore implements NotificationEventStore {
  constructor(
    private readonly filePath:string,
    private readonly envelope?:AesGcmEnvelope
  ) {}

  async putIfAbsent(
    record:NotificationEventRecord
  ):Promise<{created:boolean;record:NotificationEventRecord}> {
    return withFileMutex(this.filePath,async()=>{
      const state=await this.readSnapshot();
      const existing=state.events[record.id];
      if(existing)return {created:false,record:existing};
      state.events[record.id]=record;
      state.order.push(record.id);
      await this.writeSnapshot(state);
      return {created:true,record};
    });
  }

  async get(
    id:string,
    sellerId?:string
  ):Promise<NotificationEventRecord|undefined> {
    const state=await this.readSnapshot();
    const record=state.events[id];
    if(!record)return undefined;
    if(sellerId&&record.sellerId!==sellerId)return undefined;
    return record;
  }

  async list(
    sellerId:string,
    input:{status?:EventStatus;limit?:number;after?:string}={}
  ):Promise<NotificationEventRecord[]> {
    const state=await this.readSnapshot();
    const limit=Math.min(Math.max(input.limit??100,1),500);
    const start=input.after
      ? Math.max(0,state.order.indexOf(input.after)+1)
      : 0;
    const out:NotificationEventRecord[]=[];
    for(let i=start;i<state.order.length&&out.length<limit;i++){
      const record=state.events[state.order[i]];
      if(!record||record.sellerId!==sellerId)continue;
      if(input.status&&record.status!==input.status)continue;
      out.push(record);
    }
    return out;
  }

  async mark(
    id:string,
    sellerId:string,
    patch:Partial<
      Pick<
        NotificationEventRecord,
        'status'|'attempts'|'lastError'|'nextAttemptAt'
      >
    >
  ):Promise<NotificationEventRecord> {
    return withFileMutex(this.filePath,async()=>{
      const state=await this.readSnapshot();
      const current=state.events[id];
      if(!current||current.sellerId!==sellerId){
        throw new Error('Notification event not found');
      }
      const next:NotificationEventRecord={
        ...current,
        ...patch,
        id:current.id,
        sellerId:current.sellerId,
        updatedAt:new Date().toISOString()
      };
      state.events[id]=next;
      await this.writeSnapshot(state);
      return next;
    });
  }

  async nextPending(
    sellerId:string,
    now=new Date()
  ):Promise<NotificationEventRecord|undefined> {
    const state=await this.readSnapshot();
    for(const id of state.order){
      const record=state.events[id];
      if(!record||record.sellerId!==sellerId)continue;
      if(record.status!=='pending'&&record.status!=='failed')continue;
      if(record.nextAttemptAt&&new Date(record.nextAttemptAt)>now)continue;
      return record;
    }
    return undefined;
  }

  async claimNext(
    sellerId:string,
    now=new Date()
  ):Promise<NotificationEventRecord|undefined> {
    return withFileMutex(this.filePath,async()=>{
      const state=await this.readSnapshot();
      for(const id of state.order){
        const record=state.events[id];
        if(!record||record.sellerId!==sellerId)continue;
        if(record.status!=='pending'&&record.status!=='failed')continue;
        if(record.nextAttemptAt&&new Date(record.nextAttemptAt)>now)continue;

        const claimed:NotificationEventRecord={
          ...record,
          status:'processing',
          attempts:record.attempts+1,
          lastError:undefined,
          nextAttemptAt:undefined,
          updatedAt:new Date().toISOString()
        };
        state.events[id]=claimed;
        await this.writeSnapshot(state);
        return claimed;
      }
      return undefined;
    });
  }

  private async readSnapshot():Promise<Snapshot> {
    try{
      const raw=await readFile(this.filePath,'utf8');
      if(!raw)return structuredClone(EMPTY);

      if(this.envelope){
        try{
          return this.envelope.decrypt<Snapshot>(raw);
        }catch{
          // Migrate legacy plaintext state on the next write.
          return JSON.parse(raw) as Snapshot;
        }
      }

      return JSON.parse(raw) as Snapshot;
    }catch(error){
      if((error as NodeJS.ErrnoException).code==='ENOENT'){
        return structuredClone(EMPTY);
      }
      throw error;
    }
  }

  private async writeSnapshot(state:Snapshot):Promise<void> {
    await mkdir(dirname(this.filePath),{recursive:true});
    const temp=this.filePath+'.tmp';
    const serialized=this.envelope
      ? this.envelope.encrypt(state)
      : JSON.stringify(state);
    await writeFile(temp,serialized,{encoding:'utf8',mode:0o600});
    await rename(temp,this.filePath);
  }
}
