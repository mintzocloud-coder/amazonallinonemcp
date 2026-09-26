import { describe, expect, it, vi } from 'vitest';
import { PromotionsService } from '../src/domains/promotions.js';

// Promotions API v2025-12-01 exposes only read operations (search/get), so all
// methods must call GET without requiring any approval grant.
describe('Promotions API v2025-12-01 contract',()=>{
  it('searches with marketplace scope and CSV-joined filters',async()=>{
    const request=vi.fn().mockResolvedValue({payload:{promotions:[]}});
    const service=new PromotionsService({request} as any);

    const result=await service.search('ATVPDKIKX0DER',{
      statuses:['RUNNING','UPCOMING'],
      promotionTypes:['DEAL','COUPON'],
      asins:['B001','B002'],
      skus:['SKU-1'],
      startDateAfter:'2026-09-01T00:00:00-07:00',
      updateDateBefore:'2026-09-26T00:00:00-07:00',
      revision:'LATEST',
      limit:25,
      paginationToken:'tok',
      includedData:['ISSUES','CUSTOMER_SEGMENTS']
    });

    expect((result as {payload:{promotions:unknown[]}}).payload.promotions).toEqual([]);
    const [operation,marketplace,init]=request.mock.calls[0];
    expect(operation.id).toBe('promotions.searchPromotions.2025-12-01');
    expect(operation.method).toBe('GET');
    expect(operation.path).toBe('/promotions/2025-12-01/promotions');
    expect(operation.risk).toBe('read');
    expect(marketplace).toBe('ATVPDKIKX0DER');
    expect(init.query.marketplaceIds).toBe('ATVPDKIKX0DER');
    expect(init.query.statuses).toBe('RUNNING,UPCOMING');
    expect(init.query.promotionTypes).toBe('DEAL,COUPON');
    expect(init.query.asins).toBe('B001,B002');
    expect(init.query.skus).toBe('SKU-1');
    expect(init.query.startDateAfter).toBe('2026-09-01T00:00:00-07:00');
    expect(init.query.updateDateBefore).toBe('2026-09-26T00:00:00-07:00');
    expect(init.query.startDateBefore).toBeUndefined();
    expect(init.query.endDateAfter).toBeUndefined();
    expect(init.query.locale).toBeUndefined();
    expect(init.query.revision).toBe('LATEST');
    expect(init.query.limit).toBe(25);
    expect(init.query.paginationToken).toBe('tok');
    expect(init.query.includedData).toBe('ISSUES,CUSTOMER_SEGMENTS');
    expect(init.body).toBeUndefined();
  });

  it('search defaults to marketplace scope only',async()=>{
    const request=vi.fn().mockResolvedValue({payload:{promotions:[]}});
    const service=new PromotionsService({request} as any);

    await service.search('A21TJRUUN4KGV');

    const [operation,marketplace,init]=request.mock.calls[0];
    expect(operation.method).toBe('GET');
    expect(marketplace).toBe('A21TJRUUN4KGV');
    expect(init.query.marketplaceIds).toBe('A21TJRUUN4KGV');
    expect(init.query.statuses).toBeUndefined();
    expect(init.query.includedData).toBeUndefined();
  });

  it('gets one promotion with encoded id and optional datasets',async()=>{
    const request=vi.fn().mockResolvedValue({payload:{promotion:{promotionId:'P1'}}});
    const service=new PromotionsService({request} as any);

    await service.get('ATVPDKIKX0DER','PROMO/1',{includedData:['ISSUES','SELECTION'],locale:'en_US'});

    const [operation,marketplace,init]=request.mock.calls[0];
    expect(operation.id).toBe('promotions.getPromotion.2025-12-01');
    expect(operation.method).toBe('GET');
    expect(operation.path).toBe('/promotions/2025-12-01/promotions/PROMO%2F1');
    expect(marketplace).toBe('ATVPDKIKX0DER');
    expect(init.query.includedData).toBe('ISSUES,SELECTION');
    expect(init.query.locale).toBe('en_US');
    expect(init.body).toBeUndefined();
  });

  it('gets a selection with required revisionId and encoded ids',async()=>{
    const request=vi.fn().mockResolvedValue({payload:{items:[]}});
    const service=new PromotionsService({request} as any);

    await service.getSelection('ATVPDKIKX0DER','PROMO 1','SEL/2',7,{limit:50});

    const [operation,marketplace,init]=request.mock.calls[0];
    expect(operation.id).toBe('promotions.getSelection.2025-12-01');
    expect(operation.method).toBe('GET');
    expect(operation.path).toBe('/promotions/2025-12-01/promotions/PROMO%201/selections/SEL%2F2');
    expect(marketplace).toBe('ATVPDKIKX0DER');
    expect(init.query.revisionId).toBe(7);
    expect(init.query.limit).toBe(50);
    expect(init.query.paginationToken).toBeUndefined();
    expect(init.body).toBeUndefined();
  });
});
