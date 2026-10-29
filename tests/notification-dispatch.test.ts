import { afterEach, describe, expect, it, vi } from 'vitest';
import { createNotificationWebhookHandler } from '../src/events/webhook-handler.js';
import { NotificationProcessor } from '../src/events/processor.js';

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
});
