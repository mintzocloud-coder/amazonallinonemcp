import type { NotificationEventRecord } from './store.js';
import { FileEventStore } from './store.js';

export type NotificationHandler=(
  record:NotificationEventRecord
)=>Promise<unknown>;

export class NotificationProcessor {
  constructor(
    private readonly store:FileEventStore,
    private readonly handlers:Map<string,NotificationHandler>,
    private readonly maxAttempts=5
  ) {}

  async processNext(sellerId:string):Promise<NotificationEventRecord|undefined> {
    const record=await this.store.nextPending(sellerId);
    if(!record)return undefined;

    await this.store.mark(record.id,sellerId,{
      status:'processing',
      attempts:record.attempts+1,
      lastError:undefined,
      nextAttemptAt:undefined
    });

    const handler=
      this.handlers.get(record.event.notificationType) ??
      this.handlers.get('*');
    if(!handler){
      return this.store.mark(record.id,sellerId,{
        status:'pending',
        attempts:record.attempts,
        lastError:`No handler registered for ${record.event.notificationType}`,
        nextAttemptAt:new Date(Date.now()+5*60_000).toISOString()
      });
    }

    try{
      await handler(record);
      return this.store.mark(record.id,sellerId,{
        status:'succeeded',
        lastError:undefined
      });
    }catch(error){
      const attempts=record.attempts+1;
      if(attempts>=this.maxAttempts){
        return this.store.mark(record.id,sellerId,{
          status:'dead-letter',
          attempts,
          lastError:error instanceof Error?error.message:String(error)
        });
      }
      const delayMs=Math.min(15*60_000,1000*2**attempts);
      return this.store.mark(record.id,sellerId,{
        status:'failed',
        attempts,
        lastError:error instanceof Error?error.message:String(error),
        nextAttemptAt:new Date(Date.now()+delayMs).toISOString()
      });
    }
  }
}
