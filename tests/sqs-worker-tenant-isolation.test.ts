import { describe, expect, it, vi } from 'vitest';
import { DeleteMessageCommand, ReceiveMessageCommand } from '@aws-sdk/client-sqs';
import { NotificationSqsWorker, parseSqsSources } from '../src/events/sqs-worker.js';
import type { NotificationEventRecord, NotificationEventStore } from '../src/events/store.js';

describe('SQS notification tenant isolation',()=>{
  it('persists identical notification bodies independently for each seller',async()=>{
    const raw=JSON.stringify({notificationType:'ORDER_CHANGE',payload:{orderId:'ORDER1'}});
    const records=new Map<string,NotificationEventRecord>();
    const store={
      putIfAbsent:vi.fn(async(record:NotificationEventRecord)=>{
        const existing=records.get(record.id);
        if(existing)return {created:false,record:existing};
        records.set(record.id,record);
        return {created:true,record};
      })
    } as unknown as NotificationEventStore;
    const send=vi.fn(async(command:ReceiveMessageCommand|DeleteMessageCommand)=>{
      if(command instanceof ReceiveMessageCommand){
        return {Messages:[{Body:raw,ReceiptHandle:'receipt',MessageId:'message'}]};
      }
      return {};
    });
    const worker=new NotificationSqsWorker(store,{
      sources:[
        {sellerId:'SELLER_A',queueUrl:'https://sqs.example.test/a'},
        {sellerId:'SELLER_B',queueUrl:'https://sqs.example.test/b'}
      ]
    });
    vi.spyOn(worker as any,'client').mockReturnValue({send});

    expect(await worker.pollOnce()).toBe(2);
    expect(records.size).toBe(2);
    expect(new Set([...records.values()].map(r=>r.sellerId)))
      .toEqual(new Set(['SELLER_A','SELLER_B']));
    expect(send.mock.calls.filter(([cmd])=>cmd instanceof DeleteMessageCommand)).toHaveLength(2);
  });

  it('deduplicates a redelivery within the same seller',async()=>{
    const raw=JSON.stringify({notificationType:'ORDER_CHANGE',payload:{orderId:'ORDER1'}});
    const records=new Map<string,NotificationEventRecord>();
    const store={
      putIfAbsent:vi.fn(async(record:NotificationEventRecord)=>{
        const existing=records.get(record.id);
        if(existing)return {created:false,record:existing};
        records.set(record.id,record);
        return {created:true,record};
      })
    } as unknown as NotificationEventStore;
    const send=vi.fn(async(command:ReceiveMessageCommand|DeleteMessageCommand)=>{
      if(command instanceof ReceiveMessageCommand){
        return {Messages:[{Body:raw,ReceiptHandle:'receipt',MessageId:'message'}]};
      }
      return {};
    });
    const worker=new NotificationSqsWorker(store,{
      sources:[{sellerId:'SELLER_A',queueUrl:'https://sqs.example.test/a'}]
    });
    vi.spyOn(worker as any,'client').mockReturnValue({send});
    await worker.pollOnce();
    await worker.pollOnce();
    expect(records.size).toBe(1);
    expect(store.putIfAbsent).toHaveBeenCalledTimes(2);
  });
  it('recovers from a transient SQS receive failure and continues polling other queues',async()=>{
    const store={putIfAbsent:vi.fn()} as unknown as NotificationEventStore;
    const worker=new NotificationSqsWorker(store,{
      sources:[
        {sellerId:'SELLER_A',queueUrl:'https://sqs.example.test/a'},
        {sellerId:'SELLER_B',queueUrl:'https://sqs.example.test/b'}
      ],
      errorDelayMs:250
    });
    let receiveCount=0;
    const send=vi.fn(async()=>{
      receiveCount++;
      if(receiveCount===1){
        const error=new Error('temporary outage');
        error.name='ServiceUnavailable';
        throw error;
      }
      worker.stop();
      return {Messages:[]};
    });
    vi.spyOn(worker as any,'client').mockReturnValue({send});
    const log=vi.spyOn(console,'error').mockImplementation(()=>{});
    try{
      await expect(worker.run()).resolves.toBeUndefined();
      expect(send).toHaveBeenCalledTimes(2);
      expect(log).toHaveBeenCalledWith(
        'Amazon notification SQS poll failed; retrying:',
        'ServiceUnavailable'
      );
    }finally{
      log.mockRestore();
    }
  });

  it('returns without spinning when no SQS sources are configured',async()=>{
    const store={putIfAbsent:vi.fn()} as unknown as NotificationEventStore;
    const worker=new NotificationSqsWorker(store,{sources:[]});
    await expect(worker.run()).resolves.toBeUndefined();
    expect(await worker.pollOnce()).toBe(0);
  });

  it('rejects a queue URL assigned to multiple sellers before consuming messages',()=>{
    const sources=[
      {sellerId:'SELLER_A',queueUrl:'https://sqs.example.test/shared'},
      {sellerId:'SELLER_B',queueUrl:'https://sqs.example.test/shared'}
    ];
    expect(()=>parseSqsSources(JSON.stringify(sources))).toThrow(/Duplicate notification queue URL/);
    const store={putIfAbsent:vi.fn()} as unknown as NotificationEventStore;
    expect(()=>new NotificationSqsWorker(store,{sources})).toThrow(/Duplicate notification queue URL/);
    expect(store.putIfAbsent).not.toHaveBeenCalled();
  });

  it('rejects blank or whitespace-padded seller IDs and queue URLs',()=>{
    for(const source of [
      {sellerId:' ',queueUrl:'https://sqs.example.test/a'},
      {sellerId:'SELLER_A',queueUrl:'  '},
      {sellerId:' SELLER_A',queueUrl:'https://sqs.example.test/a'},
      {sellerId:'SELLER_A',queueUrl:'https://sqs.example.test/a '}
    ]){
      expect(()=>parseSqsSources(JSON.stringify([source]))).toThrow(/nonempty sellerId and queueUrl/);
    }
  });

});
