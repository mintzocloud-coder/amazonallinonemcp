import { describe, expect, it } from 'vitest';
import { mkdir, mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { ApprovalAuthority } from '../src/security/approval.js';

describe('ApprovalAuthority',()=>{
  it('scopes a one-time token to seller tool and marketplace',async()=>{
    const dir=await mkdtemp(join(tmpdir(),'amazon-mcp-approval-'));
    try{
      const authority=new ApprovalAuthority(Buffer.alloc(32,9),join(dir,'replay.json'));
      const issued=authority.issue({
        toolName:'delete_listing',
        sellerId:'SELLER1',
        marketplaceId:'ATVPDKIKX0DER',
        expiresInSeconds:120
      });

      const grant=await authority.verifyAndConsume(issued.token,{
        toolName:'delete_listing',
        sellerId:'SELLER1',
        marketplaceId:'ATVPDKIKX0DER'
      });
      expect(grant.toolName).toBe('delete_listing');

      await expect(authority.verifyAndConsume(issued.token,{
        toolName:'delete_listing',
        sellerId:'SELLER1',
        marketplaceId:'ATVPDKIKX0DER'
      })).rejects.toThrow(/already used/);
    }finally{
      await rm(dir,{recursive:true,force:true});
    }
  });

  it('rejects scope mismatch',async()=>{
    const dir=await mkdtemp(join(tmpdir(),'amazon-mcp-approval-'));
    try{
      const authority=new ApprovalAuthority(Buffer.alloc(32,8),join(dir,'replay.json'));
      const issued=authority.issue({toolName:'cancel_feed',sellerId:'SELLER1'});
      await expect(authority.verifyAndConsume(issued.token,{
        toolName:'delete_listing',
        sellerId:'SELLER1'
      })).rejects.toThrow(/tool scope mismatch/);
    }finally{
      await rm(dir,{recursive:true,force:true});
    }
  });

  it('scopes an Ads approval token to a profile ID',async()=>{
    const dir=await mkdtemp(join(tmpdir(),'amazon-mcp-approval-'));
    try{
      const authority=new ApprovalAuthority(Buffer.alloc(32,7),join(dir,'replay.json'));
      const issued=authority.issue({
        toolName:'ads_sp_update_campaign',
        sellerId:'SELLER1',
        scopeId:'PROFILE123'
      });

      const grant=await authority.verifyAndConsume(issued.token,{
        toolName:'ads_sp_update_campaign',
        sellerId:'SELLER1',
        scopeId:'PROFILE123'
      });
      expect(grant.scopeId).toBe('PROFILE123');
    }finally{
      await rm(dir,{recursive:true,force:true});
    }
  });

  it('rejects signed legacy scope-less tokens instead of treating them as wildcards',async()=>{
    const dir=await mkdtemp(join(tmpdir(),'amazon-mcp-approval-'));
    try{
      const authority=new ApprovalAuthority(Buffer.alloc(32,6),join(dir,'replay.json'));
      // Simulates an approval issued before the admin endpoint required scopeId.
      const issued=authority.issue({toolName:'delete_listing',sellerId:'SELLER1'});
      await expect(authority.verifyAndConsume(issued.token,{
        toolName:'delete_listing',
        sellerId:'SELLER1',
        marketplaceId:'ATVPDKIKX0DER'
      })).rejects.toThrow(/resource scope mismatch/);
      await expect(authority.verifyAndConsume(issued.token,{
        toolName:'delete_listing',
        sellerId:'SELLER1'
      })).rejects.toThrow(/resource scope mismatch/);
    }finally{
      await rm(dir,{recursive:true,force:true});
    }
  });

  it('rejects a scoped grant when the requested operation has no concrete scope',async()=>{
    const dir=await mkdtemp(join(tmpdir(),'amazon-mcp-approval-'));
    try{
      const authority=new ApprovalAuthority(Buffer.alloc(32,5),join(dir,'replay.json'));
      const issued=authority.issue({
        toolName:'ads_sp_update_campaign',
        sellerId:'SELLER1',
        scopeId:'PROFILE123'
      });
      await expect(authority.verifyAndConsume(issued.token,{
        toolName:'ads_sp_update_campaign',
        sellerId:'SELLER1'
      })).rejects.toThrow(/resource scope mismatch/);
      // A failed scope check must not consume the token.
      const grant=await authority.verifyAndConsume(issued.token,{
        toolName:'ads_sp_update_campaign',
        sellerId:'SELLER1',
        scopeId:'PROFILE123'
      });
      expect(grant.scopeId).toBe('PROFILE123');
    }finally{
      await rm(dir,{recursive:true,force:true});
    }
  });

  it('recovers after a transient replay-store write failure without reusing grants',async()=>{
    const dir=await mkdtemp(join(tmpdir(),'amazon-mcp-approval-recovery-'));
    try{
      const blocker=join(dir,'blocked');
      await writeFile(blocker,'not-a-directory');
      const authority=new ApprovalAuthority(Buffer.alloc(32,4),join(blocker,'replay.json'));
      const input={toolName:'delete_listing',sellerId:'SELLER1',scopeId:'ATVPDKIKX0DER'};
      const issued=authority.issue(input);

      // The parent is a regular file, so mkdir/flush must fail closed.
      await expect(authority.verifyAndConsume(issued.token,input)).rejects.toThrow();

      // Repair the path. The same grant was not persisted and can now be
      // consumed once; the failed write must not poison the promise chain.
      await rm(blocker);
      await mkdir(blocker);
      await expect(authority.verifyAndConsume(issued.token,input)).resolves.toMatchObject({
        toolName:'delete_listing',
        sellerId:'SELLER1'
      });
      await expect(authority.verifyAndConsume(issued.token,input)).rejects.toThrow(/already used/);

      // A fresh grant must still persist successfully after the recovery.
      const second=authority.issue(input);
      await expect(authority.verifyAndConsume(second.token,input)).resolves.toMatchObject({
        toolName:'delete_listing'
      });
    }finally{
      await rm(dir,{recursive:true,force:true});
    }
  });
});
