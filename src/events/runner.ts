import { setTimeout as sleep } from 'node:timers/promises';
import { NotificationProcessor } from './processor.js';

export interface NotificationProcessorRunnerConfig {
  sellerIds:string[];
  idleDelayMs?:number;
  errorDelayMs?:number;
}

export class NotificationProcessorRunner {
  private stopped=false;

  constructor(
    private readonly processor:NotificationProcessor,
    private readonly config:NotificationProcessorRunnerConfig
  ) {}

  stop():void {
    this.stopped=true;
  }

  async run():Promise<void> {
    this.stopped=false;

    while(!this.stopped){
      let processed=false;

      for(const sellerId of this.config.sellerIds){
        if(this.stopped)break;

        try{
          const result=await this.processor.processNext(sellerId);
          if(result)processed=true;
        }catch(error){
          console.error(
            'Notification processor error for seller '+sellerId+':',
            error instanceof Error?error.message:String(error)
          );
          await sleep(
            Math.max(this.config.errorDelayMs??5000,250),
            undefined,
            {ref:false}
          );
        }
      }

      if(!processed&&!this.stopped){
        await sleep(
          Math.max(this.config.idleDelayMs??1000,100),
          undefined,
          {ref:false}
        );
      }
    }
  }
}
