import type { EventStatus, NotificationEventStore } from './store.js';

export class NotificationEventsService {
  constructor(
    private readonly store:NotificationEventStore,
    private readonly sellerId:string
  ) {}

  list(input:{status?:EventStatus;limit?:number;after?:string}={}) {
    return this.store.list(this.sellerId,input);
  }

  get(id:string) {
    return this.store.get(id,this.sellerId);
  }

  async acknowledge(id:string) {
    const record=await this.store.get(id,this.sellerId);
    if(!record)throw new Error('Notification event not found');
    return this.store.mark(id,this.sellerId,{
      status:'succeeded',
      lastError:undefined,
      nextAttemptAt:undefined
    });
  }

  async requeue(id:string) {
    const record=await this.store.get(id,this.sellerId);
    if(!record)throw new Error('Notification event not found');
    return this.store.mark(id,this.sellerId,{
      status:'pending',
      lastError:undefined,
      nextAttemptAt:undefined
    });
  }
}
