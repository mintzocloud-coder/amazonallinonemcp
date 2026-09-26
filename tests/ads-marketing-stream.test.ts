import { describe, expect, it, vi } from 'vitest';
import { MarketingStreamService } from '../src/ads/marketing-stream.js';
import { withApprovalGrant } from '../src/security/approval.js';

function grant(toolName:string) {
  return {
    approvalId:'ads-stream-test',
    toolName,
    sellerId:'SELLER1',
    scopeId:'PROFILE1',
    marketplaceId:'PROFILE1',
    expiresAt:Math.floor(Date.now()/1000)+60
  };
}

describe('Amazon Marketing Stream',()=>{
  it('creates a subscription and verifies the read-back',async()=>{
    const request=vi.fn()
      .mockResolvedValueOnce({subscriptionId:'SUB1'})
      .mockResolvedValueOnce({
        subscriptionId:'SUB1',
        dataSetId:'advertiser-traffic-hourly',
        destinationArn:'arn:aws:sqs:us-east-1:123:q',
        notes:'test'
      });
    const service=new MarketingStreamService({request} as any);

    await expect(service.createSubscription('PROFILE1',{
      dataSetId:'advertiser-traffic-hourly',
      destinationArn:'arn:aws:sqs:us-east-1:123:q',
      approved:true
    })).rejects.toThrow(/Runtime owner approval required/);

    const result=await withApprovalGrant(grant('ads_create_stream_subscription'),()=>
      service.createSubscription('PROFILE1',{
        dataSetId:'advertiser-traffic-hourly',
        destinationArn:'arn:aws:sqs:us-east-1:123:q',
        notes:'test',
        approved:true
      })
    );
    expect(result.verified).toBe(true);
    expect(result.subscriptionId).toBe('SUB1');
    const createOp=request.mock.calls[0][0];
    expect(createOp.id).toBe('ads.streams.createSubscription');
    expect(createOp.method).toBe('POST');
    expect(createOp.path).toBe('/streams/subscriptions');
  });

  it('lists and gets subscriptions by path-bound id',async()=>{
    const request=vi.fn()
      .mockResolvedValueOnce([{subscriptionId:'SUB1'}])
      .mockResolvedValueOnce({subscriptionId:'SUB1',status:'ACTIVE'});
    const service=new MarketingStreamService({request} as any);

    await service.listSubscriptions('PROFILE1');
    expect(request.mock.calls[0][0]).toMatchObject({
      id:'ads.streams.listSubscriptions',
      method:'GET',
      path:'/streams/subscriptions'
    });

    await service.getSubscription('PROFILE1','SUB1');
    expect(request.mock.calls[1][0]).toMatchObject({
      id:'ads.streams.getSubscription',
      method:'GET',
      path:'/streams/subscriptions/SUB1'
    });
  });

  it('updates a subscription (incl. ARCHIVED status, no delete endpoint)',async()=>{
    const request=vi.fn()
      .mockResolvedValueOnce({code:'SUCCESS'})
      .mockResolvedValueOnce({subscriptionId:'SUB1',status:'ARCHIVED'});
    const service=new MarketingStreamService({request} as any);

    await expect(service.updateSubscription('PROFILE1',{
      subscriptionId:'SUB1',
      status:'ARCHIVED',
      approved:true
    })).rejects.toThrow(/Runtime owner approval required/);

    const result=await withApprovalGrant(grant('ads_update_stream_subscription'),()=>
      service.updateSubscription('PROFILE1',{
        subscriptionId:'SUB1',
        status:'ARCHIVED',
        approved:true
      })
    );
    expect(result.verified).toBe(true);
    const updateOp=request.mock.calls[0][0];
    expect(updateOp.id).toBe('ads.streams.updateSubscription');
    expect(updateOp.method).toBe('PUT');
    expect(updateOp.path).toBe('/streams/subscriptions/SUB1');
    expect(request.mock.calls[0][2].body).toEqual({status:'ARCHIVED'});
  });
});
