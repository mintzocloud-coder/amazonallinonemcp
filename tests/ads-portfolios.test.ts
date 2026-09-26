import { describe, expect, it, vi } from 'vitest';
import { PortfoliosService, PORTFOLIO_V3_ACCEPT } from '../src/ads/portfolios.js';
import { withApprovalGrant } from '../src/security/approval.js';

function grant(toolName:string) {
  return {
    approvalId:'ads-portfolio-test',
    toolName,
    sellerId:'SELLER1',
    scopeId:'PROFILE1',
    marketplaceId:'PROFILE1',
    expiresAt:Math.floor(Date.now()/1000)+60
  };
}

describe('Portfolios v3',()=>{
  it('lists portfolios with the v3 Accept header',async()=>{
    const request=vi.fn().mockResolvedValue({portfolios:[],nextToken:undefined});
    const service=new PortfoliosService({request} as any);
    await service.listPortfolios('PROFILE1',{stateFilter:'enabled'});
    expect(request).toHaveBeenCalledTimes(1);
    const [op,profileId,init]=request.mock.calls[0];
    expect(op.id).toBe('ads.portfolios.list.v3');
    expect(op.method).toBe('POST');
    expect(op.path).toBe('/portfolios/list');
    expect(profileId).toBe('PROFILE1');
    expect(init.headers.Accept).toBe(PORTFOLIO_V3_ACCEPT);
    expect(init.headers.Accept).toBe('application/vnd.spPortfolio.v3+json');
    expect(init.body).toEqual({stateFilter:'enabled'});
  });

  it('requires approval for portfolio creation and verifies by read-back',async()=>{
    const request=vi.fn()
      .mockResolvedValueOnce([{code:'SUCCESS',portfolioId:'P1'}])
      .mockResolvedValueOnce({portfolios:[{portfolioId:'P1',name:'Brand A',state:'enabled'}]});
    const service=new PortfoliosService({request} as any);

    await expect(service.createPortfolios('PROFILE1',{
      portfolios:[{name:'Brand A',state:'enabled',budget:{budget:100,policy:'monthlyRecurring'}}],
      approved:true
    })).rejects.toThrow(/Runtime owner approval required/);

    const result=await withApprovalGrant(grant('ads_create_portfolios'),()=>
      service.createPortfolios('PROFILE1',{
        portfolios:[{name:'Brand A',state:'enabled',budget:{budget:100,policy:'monthlyRecurring'}}],
        approved:true
      })
    );
    expect(result.verified).toBe(true);
    expect(result.portfolioIds).toEqual(['P1']);
    const createOp=request.mock.calls[0][0];
    expect(createOp.id).toBe('ads.portfolios.create.v3');
    expect(createOp.path).toBe('/portfolios');
    expect(request.mock.calls[0][2].headers.Accept).toBe(PORTFOLIO_V3_ACCEPT);
    // official v3 requires budget (amount+policy) on create — it must go on the wire
    expect(request.mock.calls[0][2].body).toEqual({
      portfolios:[{name:'Brand A',state:'enabled',budget:{budget:100,policy:'monthlyRecurring'}}]
    });
  });

  it('updates portfolios via PUT /portfolios',async()=>{
    const request=vi.fn()
      .mockResolvedValueOnce([{code:'SUCCESS',portfolioId:'P1'}])
      .mockResolvedValueOnce({portfolios:[{portfolioId:'P1',name:'Renamed',state:'paused'}]});
    const service=new PortfoliosService({request} as any);
    const result=await withApprovalGrant(grant('ads_update_portfolios'),()=>
      service.updatePortfolios('PROFILE1',{
        portfolios:[{portfolioId:'P1',name:'Renamed',state:'paused'}],
        approved:true
      })
    );
    expect(result.verified).toBe(true);
    const updateOp=request.mock.calls[0][0];
    expect(updateOp.id).toBe('ads.portfolios.update.v3');
    expect(updateOp.method).toBe('PUT');
    expect(updateOp.path).toBe('/portfolios');
  });

  it('reads portfolio budget usage via POST /portfolios/budget/usage',async()=>{
    const request=vi.fn().mockResolvedValue({budgetUsage:[]});
    const service=new PortfoliosService({request} as any);
    await service.portfolioBudgetUsage('PROFILE1',{});
    const [op,_,init]=request.mock.calls[0];
    expect(op.id).toBe('ads.portfolios.budgetUsage.v3');
    expect(op.path).toBe('/portfolios/budget/usage');
    expect(init.headers.Accept).toBe(PORTFOLIO_V3_ACCEPT);
  });
});
