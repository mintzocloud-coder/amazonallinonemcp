import { describe, expect, it, vi } from 'vitest';
import { MessagingService } from '../src/domains/messaging.js';
import { withApprovalGrant } from '../src/security/approval.js';

function approved<T>(fn:()=>T):T {
  return withApprovalGrant({
    approvalId:'messaging-test',
    toolName:'send_messaging_action',
    sellerId:'SELLER1',
    scopeId:'ATVPDKIKX0DER',
    marketplaceId:'ATVPDKIKX0DER',
    expiresAt:Math.floor(Date.now()/1000)+60
  },fn);
}

describe('MessagingService safety',()=>{
  it('executes only an Amazon-advertised text action and forces marketplace query',async()=>{
    const request=vi.fn()
      .mockResolvedValueOnce({
        links:[
          {
            href:
              '/messaging/v1/orders/ORDER-1/messages/confirmOrderDetails'+
              '?marketplaceIds=ATVPDKIKX0DER'
          }
        ]
      })
      .mockResolvedValueOnce({ok:true});

    const service=new MessagingService({request} as any);

    const result=await approved(()=>service.sendAllowedAction(
      'ATVPDKIKX0DER',
      '/messaging/v1/orders/ORDER-1/messages/confirmOrderDetails?marketplaceIds=OTHER&unexpected=1',
      {text:'Order details confirmed.'},
      true
    ));

    expect(result).toEqual({ok:true});
    expect(request).toHaveBeenCalledTimes(2);

    const write=request.mock.calls[1];
    expect(write[0]).toMatchObject({
      id:'messaging.executeAllowedAction.confirmOrderDetails.v1',
      method:'POST',
      path:'/messaging/v1/orders/ORDER-1/messages/confirmOrderDetails'
    });
    expect(write[2]).toEqual({
      query:{marketplaceIds:'ATVPDKIKX0DER'},
      body:{text:'Order details confirmed.'}
    });
  });

  it('refuses an action Amazon did not advertise',async()=>{
    const request=vi.fn().mockResolvedValue({
      links:[
        {
          href:
            '/messaging/v1/orders/ORDER-1/messages/confirmDeliveryDetails'+
            '?marketplaceIds=ATVPDKIKX0DER'
        }
      ]
    });
    const service=new MessagingService({request} as any);

    await expect(approved(()=>service.sendAllowedAction(
      'ATVPDKIKX0DER',
      '/messaging/v1/orders/ORDER-1/messages/confirmOrderDetails',
      {text:'hello'},
      true
    ))).rejects.toThrow(/did not advertise/);

    expect(request).toHaveBeenCalledTimes(1);
  });

  it('blocks attachment-only actions from the generic text tool before network access',async()=>{
    const request=vi.fn();
    const service=new MessagingService({request} as any);

    await expect(service.sendAllowedAction(
      'ATVPDKIKX0DER',
      '/messaging/v1/orders/ORDER-1/messages/invoice',
      {},
      true
    )).rejects.toThrow(/dedicated send_messaging_action_with_attachments/);

    expect(request).not.toHaveBeenCalled();
  });

  it('enforces action-specific text limits',async()=>{
    const request=vi.fn();
    const service=new MessagingService({request} as any);

    await expect(service.sendAllowedAction(
      'ATVPDKIKX0DER',
      '/messaging/v1/orders/ORDER-1/messages/digitalAccessKey',
      {text:'x'.repeat(401)},
      true
    )).rejects.toThrow();

    expect(request).not.toHaveBeenCalled();
  });
});
