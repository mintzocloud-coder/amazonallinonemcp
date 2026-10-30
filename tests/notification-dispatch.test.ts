import { afterEach, describe, expect, it, vi } from 'vitest';
import { createNotificationWebhookHandler } from '../src/events/webhook-handler.js';
import { NotificationProcessor } from '../src/events/processor.js';
import { NotificationProcessorRunner } from '../src/events/runner.js';

afterEach(()=>vi.unstubAllGlobals());

describe('notification proactive dispatch',()=>{
  it('redacts PII and signs webhook delivery',async()=>{
    const fetchMock=vi.fn().mockResolvedValue(new Response('',{status:200}));
    vi.stubGlobal('fetch',fetchMock);

    const handler=createNotificationWebhookHandler({
      url:'https://events.example.test/hook',
      secret:'owner-secret'
    });

    await handler({
      id:'EVENT1',
      sellerId:'SELLER1',
      source:'sqs',
      event:{
        notificationType:'ORDER_CHANGE',
        payload:{
          buyerEmail:'buyer@example.com',
          nextToken:'keep-me',
          safe:'ok'
        }
      },
      status:'processing',
      attempts:1,
      receivedAt:new Date().toISOString(),
      updatedAt:new Date().toISOString()
    });

    const [,init]=fetchMock.mock.calls[0];
    const parsed=JSON.parse(String(init.body));
    expect(parsed.payload.buyerEmail).toBe('[redacted]');
    expect(parsed.payload.nextToken).toBe('keep-me');
    expect(parsed.payload.safe).toBe('ok');
    expect(init.headers['x-amazonallinonemcp-signature']).toMatch(/^sha256=/);
  });

  it('rejects unsafe webhook URL schemes and embedded credentials',()=>{
    expect(()=>createNotificationWebhookHandler({
      url:'ftp://localhost/hook'
    })).toThrow(/HTTPS/);
    expect(()=>createNotificationWebhookHandler({
      url:'http://events.example.test/hook'
    })).toThrow(/HTTPS/);
    expect(()=>createNotificationWebhookHandler({
      url:'https://user:password@events.example.test/hook'
    })).toThrow(/credentials/);
    expect(()=>createNotificationWebhookHandler({
      url:'http://localhost:8080/hook'
    })).not.toThrow();
  });

  it('disallows redirects and does not leak webhook response bodies into errors',async()=>{
    const fetchMock=vi.fn().mockResolvedValue(
      new Response('buyer@example.com secret=private',{status:502})
    );
    vi.stubGlobal('fetch',fetchMock);
    const handler=createNotificationWebhookHandler({
      url:'https://events.example.test/hook',
      secret:'owner-secret'
    });
    const record={
      id:'EVENT3',
      sellerId:'SELLER1',
      source:'sqs' as const,
      event:{notificationType:'ORDER_CHANGE',payload:{safe:'ok'}},
      status:'processing' as const,
      attempts:1,
      receivedAt:new Date().toISOString(),
      updatedAt:new Date().toISOString()
    };
    await expect(handler(record)).rejects.toThrow(
      /^Notification webhook returned HTTP 502$/
    );
    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(fetchMock.mock.calls[0][1].redirect).toBe('error');
  });

  it('uses wildcard handler for unknown notification types',async()=>{
    const mark=vi.fn()
      .mockResolvedValueOnce({status:'succeeded'});
    const store={
      claimNext:vi.fn().mockResolvedValue({
        id:'EVENT2',
        sellerId:'SELLER1',
        source:'sqs',
        event:{notificationType:'SOME_NEW_NOTIFICATION',payload:{}},
        status:'processing',
        attempts:1,
        receivedAt:new Date().toISOString(),
        updatedAt:new Date().toISOString()
      }),
      mark
    };
    const wildcard=vi.fn().mockResolvedValue(undefined);
    const processor=new NotificationProcessor(
      store as any,
      new Map([['*',wildcard]])
    );

    const result=await processor.processNext('SELLER1');
    expect(wildcard).toHaveBeenCalledTimes(1);
    expect(result).toMatchObject({status:'succeeded'});
  });

  it('never persists raw handler errors on retries or dead-letter events',async()=>{
    const secret='Bearer secret-token buyer@example.com';
    const store={
      claimNext:vi.fn().mockResolvedValue({
        id:'EVENT4',sellerId:'SELLER1',source:'sqs',
        event:{notificationType:'ORDER_CHANGE',payload:{}},
        status:'processing',attempts:1,
        receivedAt:new Date().toISOString(),
        updatedAt:new Date().toISOString()
      }),
      mark:vi.fn().mockImplementation(async(_id,_seller,patch)=>patch)
    };
    const handler=vi.fn().mockRejectedValue(new Error(secret));
    const processor=new NotificationProcessor(
      store as any,new Map([['ORDER_CHANGE',handler]]),2
    );
    const retry=await processor.processNext('SELLER1');
    expect(retry).toMatchObject({
      status:'failed',lastError:'Notification handler failed'
    });
    expect(JSON.stringify(store.mark.mock.calls)).not.toContain(secret);

    store.claimNext.mockResolvedValueOnce({
      id:'EVENT4',sellerId:'SELLER1',source:'sqs',
      event:{notificationType:'ORDER_CHANGE',payload:{}},
      status:'processing',attempts:2,
      receivedAt:new Date().toISOString(),
      updatedAt:new Date().toISOString()
    });
    const deadLetter=await processor.processNext('SELLER1');
    expect(deadLetter).toMatchObject({
      status:'dead-letter',lastError:'Notification handler failed'
    });
    expect(JSON.stringify(store.mark.mock.calls)).not.toContain(secret);
  });

  it('preserves safe webhook status but not untrusted notification types',async()=>{
    const store={
      claimNext:vi.fn().mockResolvedValue({
        id:'EVENT5',sellerId:'SELLER1',source:'sqs',
        event:{notificationType:'TOKEN-secret-value',payload:{}},
        status:'processing',attempts:1,
        receivedAt:new Date().toISOString(),
        updatedAt:new Date().toISOString()
      }),
      mark:vi.fn().mockImplementation(async(_id,_seller,patch)=>patch)
    };
    const processor=new NotificationProcessor(store as any,new Map());
    expect(await processor.processNext('SELLER1')).toMatchObject({
      lastError:'No notification handler registered'
    });
    expect(JSON.stringify(store.mark.mock.calls)).not.toContain('TOKEN-secret-value');

    store.claimNext.mockResolvedValueOnce({
      id:'EVENT6',sellerId:'SELLER1',source:'sqs',
      event:{notificationType:'ORDER_CHANGE',payload:{}},
      status:'processing',attempts:1,
      receivedAt:new Date().toISOString(),
      updatedAt:new Date().toISOString()
    });
    const webhook=vi.fn().mockRejectedValue(
      new Error('Notification webhook returned HTTP 503')
    );
    const second=new NotificationProcessor(
      store as any,new Map([['ORDER_CHANGE',webhook]])
    );
    expect(await second.processNext('SELLER1')).toMatchObject({
      lastError:'Notification webhook returned HTTP 503'
    });
  });

  it('does not log seller IDs or raw errors from processor runner',async()=>{
    const logger=vi.spyOn(console,'error').mockImplementation(()=>undefined);
    let runner:NotificationProcessorRunner;
    const processor={
      processNext:vi.fn().mockImplementation(async()=>{
        runner.stop();
        throw new Error('Bearer secret-token buyer@example.com');
      })
    };
    runner=new NotificationProcessorRunner(processor as any,{
      sellerIds:['SELLER-PRIVATE'],errorDelayMs:250
    });
    try{
      await runner.run();
      expect(logger).toHaveBeenCalledWith('Notification processor failed');
      expect(JSON.stringify(logger.mock.calls)).not.toContain('secret-token');
      expect(JSON.stringify(logger.mock.calls)).not.toContain('SELLER-PRIVATE');
    }finally{
      logger.mockRestore();
    }
  });
});
