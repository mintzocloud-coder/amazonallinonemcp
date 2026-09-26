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

  it('uses wildcard handler for unknown notification types',async()=>{
    const mark=vi.fn()
      .mockResolvedValueOnce({})
      .mockResolvedValueOnce({status:'succeeded'});
    const store={
      nextPending:vi.fn().mockResolvedValue({
        id:'EVENT2',
        sellerId:'SELLER1',
        source:'sqs',
        event:{notificationType:'SOME_NEW_NOTIFICATION',payload:{}},
        status:'pending',
        attempts:0,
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
