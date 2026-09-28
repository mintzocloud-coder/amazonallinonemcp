import { describe, expect, it, vi } from 'vitest';
import { BrandStoresService } from '../src/ads/brand-stores.js';
import { BillingService } from '../src/ads/billing.js';

describe('Brand Stores',()=>{
  it('lists stores via POST /brand/stores/v1/stores/list',async()=>{
    const request=vi.fn().mockResolvedValue({stores:[{brandEntityId:'BE1'}]});
    const service=new BrandStoresService({request} as any);
    await service.listStores('PROFILE1');
    expect(request.mock.calls[0][0]).toMatchObject({
      id:'ads.stores.list',
      method:'POST',
      path:'/brand/stores/v1/stores/list',
      risk:'read'
    });
  });

  it('reads insights via POST /stores/{brandEntityId}/insights',async()=>{
    const request=vi.fn().mockResolvedValue({metrics:[]});
    const service=new BrandStoresService({request} as any);
    await service.storeInsights('PROFILE1',{
      brandEntityId:'BE1',
      startDate:'20260101',
      endDate:'20260131',
      metrics:['storeTraffic']
    });
    expect(request.mock.calls[0][0]).toMatchObject({
      id:'ads.stores.insights',
      method:'POST',
      path:'/stores/BE1/insights'
    });
    expect(request.mock.calls[0][2].body).toEqual({
      startDate:'20260101',
      endDate:'20260131',
      metrics:['storeTraffic']
    });
  });
});

describe('Billing',()=>{
  it('hits invoice summaries, statuses, and notifications',async()=>{
    const request=vi.fn().mockResolvedValue({});
    const service=new BillingService({request} as any);

    await service.listInvoiceSummaries('PROFILE1');
    expect(request.mock.calls[0][0]).toMatchObject({
      id:'ads.billing.invoiceSummaries.list',
      method:'POST',
      path:'/invoiceSummaries/list',
      risk:'read'
    });

    await service.billingStatuses('PROFILE1');
    expect(request.mock.calls[1][0]).toMatchObject({
      id:'ads.billing.statuses',
      method:'POST',
      path:'/billing/statuses',
      risk:'read'
    });

    await service.billingNotifications('PROFILE1');
    expect(request.mock.calls[2][0]).toMatchObject({
      id:'ads.billing.notifications',
      method:'POST',
      path:'/billing/notifications',
      risk:'read'
    });
  });
});
