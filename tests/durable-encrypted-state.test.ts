import { describe, expect, it } from 'vitest';
import { mkdtemp, readFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { AesGcmEnvelope } from '../src/security/encrypted-store.js';
import { FileJobStore } from '../src/jobs/job-store.js';
import { FileEventStore } from '../src/events/store.js';

describe('encrypted durable state',()=>{
  it('encrypts jobs and preserves concurrent writes across store instances',async()=>{
    const dir=await mkdtemp(join(tmpdir(),'amazon-mcp-state-'));
    try{
      const path=join(dir,'jobs.enc');
      const envelope=new AesGcmEnvelope(Buffer.alloc(32,4));
      const a=new FileJobStore(path,envelope);
      const b=new FileJobStore(path,envelope);

      const [first,second]=await Promise.all([
        a.create('test',{secret:'first-secret'},'SELLER1'),
        b.create('test',{secret:'second-secret'},'SELLER1')
      ]);

      const raw=await readFile(path,'utf8');
      expect(raw).not.toContain('first-secret');
      expect(raw).not.toContain('second-secret');

      const reader=new FileJobStore(path,envelope);
      await expect(reader.get(first.id,'SELLER1')).resolves.toMatchObject({
        id:first.id,
        input:{secret:'first-secret'}
      });
      await expect(reader.get(second.id,'SELLER1')).resolves.toMatchObject({
        id:second.id,
        input:{secret:'second-secret'}
      });
    }finally{
      await rm(dir,{recursive:true,force:true});
    }
  });

  it('encrypts notification payloads and deduplicates concurrent deliveries',async()=>{
    const dir=await mkdtemp(join(tmpdir(),'amazon-mcp-events-'));
    try{
      const path=join(dir,'events.enc');
      const envelope=new AesGcmEnvelope(Buffer.alloc(32,5));
      const a=new FileEventStore(path,envelope);
      const b=new FileEventStore(path,envelope);
      const now=new Date().toISOString();
      const record={
        id:'EVENT1',
        sellerId:'SELLER1',
        source:'sqs' as const,
        event:{
          notificationType:'ORDER_CHANGE',
          payload:{buyerEmail:'secret@example.com'}
        },
        status:'pending' as const,
        attempts:0,
        receivedAt:now,
        updatedAt:now
      };

      const results=await Promise.all([
        a.putIfAbsent(record),
        b.putIfAbsent(record)
      ]);

      expect(results.filter(result=>result.created)).toHaveLength(1);
      const raw=await readFile(path,'utf8');
      expect(raw).not.toContain('secret@example.com');

      const reader=new FileEventStore(path,envelope);
      await expect(reader.get('EVENT1','SELLER1')).resolves.toMatchObject({
        event:{payload:{buyerEmail:'secret@example.com'}}
      });
    }finally{
      await rm(dir,{recursive:true,force:true});
    }
  });
});
