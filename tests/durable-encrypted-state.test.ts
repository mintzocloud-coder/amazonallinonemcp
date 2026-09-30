import { describe, expect, it } from 'vitest';
import { copyFile, mkdir, mkdtemp, readFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { AesGcmEnvelope } from '../src/security/encrypted-store.js';
import { FileJobStore } from '../src/jobs/job-store.js';
import { FileEventStore } from '../src/events/store.js';
import { PersistentOAuthStore } from '../src/auth/persistent-oauth-store.js';
import { AdsSessionStore } from '../src/ads/store.js';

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

  it('restores encrypted OAuth, Ads, jobs and notification state from a volume backup',async()=>{
    const dir=await mkdtemp(join(tmpdir(),'amazon-mcp-restore-'));
    try{
      const live=join(dir,'live');
      const backup=join(dir,'backup');
      await mkdir(live,{recursive:true});
      await mkdir(backup,{recursive:true});

      const key=Buffer.alloc(32,9);
      const oauthPath=join(live,'oauth.enc');
      const adsPath=join(live,'ads.enc');
      const jobsPath=join(live,'jobs.enc');
      const eventsPath=join(live,'events.enc');

      const oauth=await PersistentOAuthStore.open(oauthPath,key);
      await oauth.registerClient({
        client_id:'CLIENT1',
        client_name:'restore-test',
        redirect_uris:['https://example.test/callback']
      } as any);
      const issued=await oauth.issue({
        clientId:'CLIENT1',
        scopes:['mcp'],
        amazon:{
          accessToken:'lwa-access-secret',
          refreshToken:'lwa-refresh-secret',
          expiresAt:Date.now()+60_000,
          tokenType:'bearer',
          sellerId:'SELLER1',
          marketplaceIds:['ATVPDKIKX0DER']
        }
      });

      const ads=await AdsSessionStore.open(adsPath,key);
      await ads.setSeller({
        sellerId:'SELLER1',
        refreshToken:'ads-refresh-secret',
        region:'na',
        profiles:[{
          profileId:'PROFILE1',
          countryCode:'US'
        }],
        selectedProfileId:'PROFILE1',
        linkedAt:new Date().toISOString()
      });

      const envelope=new AesGcmEnvelope(key);
      const jobs=new FileJobStore(jobsPath,envelope);
      const job=await jobs.create(
        'restore-test',
        {secret:'job-secret'},
        'SELLER1'
      );

      const events=new FileEventStore(eventsPath,envelope);
      const now=new Date().toISOString();
      await events.putIfAbsent({
        id:'EVENT-RESTORE',
        sellerId:'SELLER1',
        source:'sqs',
        event:{
          notificationType:'ORDER_CHANGE',
          payload:{buyerEmail:'restore@example.com'}
        },
        status:'pending',
        attempts:0,
        receivedAt:now,
        updatedAt:now
      });

      for(const name of ['oauth.enc','ads.enc','jobs.enc','events.enc']){
        await copyFile(join(live,name),join(backup,name));
      }

      await rm(live,{recursive:true,force:true});
      await mkdir(live,{recursive:true});
      for(const name of ['oauth.enc','ads.enc','jobs.enc','events.enc']){
        await copyFile(join(backup,name),join(live,name));
      }

      const restoredOauth=await PersistentOAuthStore.open(oauthPath,key);
      await expect(restoredOauth.getClient('CLIENT1')).resolves.toMatchObject({
        client_id:'CLIENT1'
      });
      expect(restoredOauth.getAccess(issued.accessToken)?.amazon).toMatchObject({
        sellerId:'SELLER1',
        refreshToken:'lwa-refresh-secret'
      });

      const restoredAds=await AdsSessionStore.open(adsPath,key);
      await expect(restoredAds.getSeller('SELLER1')).resolves.toMatchObject({
        refreshToken:'ads-refresh-secret',
        selectedProfileId:'PROFILE1'
      });

      const restoredJobs=new FileJobStore(jobsPath,envelope);
      await expect(restoredJobs.get(job.id,'SELLER1')).resolves.toMatchObject({
        input:{secret:'job-secret'}
      });

      const restoredEvents=new FileEventStore(eventsPath,envelope);
      await expect(
        restoredEvents.get('EVENT-RESTORE','SELLER1')
      ).resolves.toMatchObject({
        event:{payload:{buyerEmail:'restore@example.com'}}
      });

      const restoredRaw=await Promise.all(
        ['oauth.enc','ads.enc','jobs.enc','events.enc']
          .map(name=>readFile(join(live,name),'utf8'))
      );
      expect(restoredRaw.join('\n')).not.toContain('lwa-refresh-secret');
      expect(restoredRaw.join('\n')).not.toContain('ads-refresh-secret');
      expect(restoredRaw.join('\n')).not.toContain('restore@example.com');
    }finally{
      await rm(dir,{recursive:true,force:true});
    }
  });

  it('recovers the oauth write chain after a failed flush instead of poisoning it',async()=>{
    const dir=await mkdtemp(join(tmpdir(),'amazon-mcp-oauth-flush-'));
    try{
      const key=Buffer.alloc(32,9);
      const oauthPath=join(dir,'oauth.enc');
      // Block the atomic temp-file write: a directory at the temp path makes
      // writeFile fail with EISDIR for any user (even root).
      await mkdir(`${oauthPath}.tmp`,{recursive:true});
      const oauth=await PersistentOAuthStore.open(oauthPath,key);
      await expect(oauth.registerClient({
        client_id:'POISON1',
        redirect_uris:['https://example.test/callback']
      } as any)).rejects.toThrow(/EISDIR/);
      // Unblock: the next flush must retry and succeed, not rethrow the stale
      // error from a poisoned write chain.
      await rm(`${oauthPath}.tmp`,{recursive:true});
      await expect(oauth.registerClient({
        client_id:'RECOVERED1',
        redirect_uris:['https://example.test/callback']
      } as any)).resolves.toMatchObject({client_id:'RECOVERED1'});
      await expect(oauth.getClient('RECOVERED1')).resolves.toMatchObject({client_id:'RECOVERED1'});
      // The client from the failed attempt was kept in memory and persisted too.
      await expect(oauth.getClient('POISON1')).resolves.toMatchObject({client_id:'POISON1'});
    }finally{
      await rm(dir,{recursive:true,force:true});
    }
  });
});
