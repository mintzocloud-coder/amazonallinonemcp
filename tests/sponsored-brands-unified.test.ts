import { describe, expect, it, vi } from 'vitest';
import { SponsoredBrandsUnifiedService } from '../src/ads/sb-unified.js';
import { withApprovalGrant } from '../src/security/approval.js';

function approved<T>(fn:()=>T):T {
  return withApprovalGrant({
    approvalId:'sb-unified-test',
    toolName:'ads_sb_test',
    sellerId:'SELLER1',
    scopeId:'PROFILE1',
    marketplaceId:'PROFILE1',
    expiresAt:Math.floor(Date.now()/1000)+60
  },fn);
}

describe('Sponsored Brands Unified API',()=>{
  it('always queries with Sponsored Brands ad-product filter and unified headers',async()=>{
    const request=vi.fn().mockResolvedValue({
      campaigns:[]
    });

    const service=new SponsoredBrandsUnifiedService({
      request
    } as any);

    await service.listCampaigns(
      'PROFILE1',
      {states:['ENABLED']}
    );

    expect(request).toHaveBeenCalledTimes(1);
    expect(request.mock.calls[0][1]).toBe('PROFILE1');
    expect(request.mock.calls[0][2]).toMatchObject({
      headerMode:'unified',
      body:{
        adProductFilter:{
          include:['SPONSORED_BRANDS']
        },
        stateFilter:{
          include:['ENABLED']
        }
      }
    });
  });

  it('creates a campaign and verifies the returned ID by exact query',async()=>{
    const request=vi.fn()
      .mockResolvedValueOnce({
        success:[{
          index:0,
          campaign:{
            campaignId:'C1'
          }
        }],
        error:[]
      })
      .mockResolvedValueOnce({
        campaigns:[{
          campaignId:'C1',
          adProduct:'SPONSORED_BRANDS',
          marketplaceScope:'SINGLE_MARKETPLACE',
          name:'Launch',
          state:'PAUSED',
          costType:'CPC',
          startDateTime:'2026-09-27T00:00:00Z',
          budgets:[{
            budgetValue:{
              monetaryBudgetValue:{
                monetaryBudget:{
                  value:25
                }
              }
            }
          }]
        }]
      });

    const service=new SponsoredBrandsUnifiedService({
      request
    } as any);

    const result=await approved(()=>service.createCampaign(
      'PROFILE1',
      {
        name:'Launch',
        costType:'CPC',
        startDateTime:'2026-09-27T00:00:00Z',
        budgetValue:25,
        approved:true
      }
    ));

    expect(result.verified).toBe(true);
    expect(result.verificationStatus).toBe('verified');
    expect(request).toHaveBeenCalledTimes(2);
  });

  it('creates a manual-collection ad with structured creative and verifies it',async()=>{
    const request=vi.fn()
      .mockResolvedValueOnce({
        success:[{
          index:0,
          ad:{adId:'AD1'}
        }],
        error:[]
      })
      .mockResolvedValueOnce({
        ads:[{
          adId:'AD1',
          adGroupId:'AG1',
          adProduct:'SPONSORED_BRANDS',
          adType:'COMPONENT',
          name:'Manual',
          state:'PAUSED'
        }]
      });

    const service=new SponsoredBrandsUnifiedService({
      request
    } as any);

    const result=await approved(()=>service.createAd(
      'PROFILE1',
      {
        adGroupId:'AG1',
        name:'Manual',
        creative:{
          format:'MANUAL_COLLECTION',
          brand:'Example Brand',
          productIds:['B000000001','B000000002','B000000003'],
          landingPageType:'ASIN_LIST'
        },
        approved:true
      }
    ));

    expect(result.verified).toBe(true);

    const body=request.mock.calls[0][2].body;
    expect(body.ads[0].creative.componentCreative)
      .toHaveProperty('manualCollectionSettings');
    expect(body.ads[0].creative.componentCreative
      .manualCollectionSettings.productInclusions)
      .toHaveLength(3);
  });

  it('verifies delete when the exact-ID query no longer returns the resource',async()=>{
    const request=vi.fn()
      .mockResolvedValueOnce({
        success:[{
          index:0,
          target:{targetId:'T1'}
        }],
        error:[]
      })
      .mockResolvedValueOnce({
        targets:[]
      });

    const service=new SponsoredBrandsUnifiedService({
      request
    } as any);

    const result=await approved(()=>service.deleteTarget(
      'PROFILE1',
      'T1',
      true
    ));

    expect(result.verified).toBe(true);
    expect(result.verificationStatus).toBe('verified');
  });
});
