import type { NotificationEventRecord, NotificationEventStore } from './store.js';

export type NotificationHandler=(
  record:NotificationEventRecord
)=>Promise<unknown>;

export class NotificationProcessor {
  constructor(
    private readonly store:NotificationEventStore,
    private readonly handlers:Map<string,NotificationHandler>,
    private readonly maxAttempts=5
  ) {}

  async processNext(sellerId:string):Promise<NotificationEventRecord|undefined> {
    const record=await this.store.claimNext(sellerId);
    if(!record)return undefined;

    const handler=
      this.handlers.get(record.event.notificationType) ??
      this.handlers.get('*');
    if(!handler){
      return this.store.mark(record.id,sellerId,{
        status:'pending',
        attempts:Math.max(0,record.attempts-1),
        lastError:'No notification handler registered',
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
      // Handler errors may contain credentials, payload PII, or request URLs.
      // Event errors are persisted and returned through MCP, so only retain
      // a known-safe HTTP status or a fixed diagnostic message.
      const safeError=error instanceof Error &&
        /^Notification webhook returned HTTP [1-5]\d{2}$/.test(error.message)
          ? error.message
          : 'Notification handler failed';
      const attempts=record.attempts;
      if(attempts>=this.maxAttempts){
        return this.store.mark(record.id,sellerId,{
          status:'dead-letter',
          attempts,
          lastError:safeError
        });
      }
      const delayMs=Math.min(15*60_000,1000*2**attempts);
      return this.store.mark(record.id,sellerId,{
        status:'failed',
        attempts,
        lastError:safeError,
        nextAttemptAt:new Date(Date.now()+delayMs).toISOString()
      });
    }
  }
}
