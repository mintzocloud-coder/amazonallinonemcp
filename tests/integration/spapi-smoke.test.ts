import { describe, expect, it } from 'vitest';
import { createLocalRuntime } from '../../src/runtime.js';

const enabled=process.env.RUN_AMAZON_INTEGRATION_TESTS==='1';

describe.skipIf(!enabled)('Amazon SP-API integration smoke',()=>{
  it('authenticates and resolves marketplace participations',async()=>{
    const marketplaceId=process.env.DEFAULT_MARKETPLACE_ID;
    if(!marketplaceId)throw new Error('DEFAULT_MARKETPLACE_ID is required');

    const runtime=createLocalRuntime(process.env);
    const result=await runtime.sellers.getMarketplaceParticipations(
      marketplaceId
    );

    expect(result).toBeTruthy();
  });

  it('can perform a safe FBA inventory read',async()=>{
    const marketplaceId=process.env.DEFAULT_MARKETPLACE_ID;
    if(!marketplaceId)throw new Error('DEFAULT_MARKETPLACE_ID is required');

    const runtime=createLocalRuntime(process.env);
    const result=await runtime.inventory.getSummaries(marketplaceId,{
      sellerSkus:[]
    });

    expect(result).toBeTruthy();
  });
});
