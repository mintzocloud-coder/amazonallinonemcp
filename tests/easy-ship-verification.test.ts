import { describe, expect, it, vi } from 'vitest';
import { EasyShipService } from '../src/domains/easy-ship.js';
import { withApprovalGrant } from '../src/security/approval.js';

function approved<T>(fn:()=>T):T {
  return withApprovalGrant({
    approvalId:'easy-ship-test',
    toolName:'test',
    sellerId:'SELLER1',
    scopeId:'ATVPDKIKX0DER',
    marketplaceId:'ATVPDKIKX0DER',
    expiresAt:Math.floor(Date.now()/1000)+60
  },fn);
}

describe('Easy Ship verification',()=>{
  it('verifies single scheduled package by authoritative order read-back',async()=>{
    const timeSlot={
      handoverMethod:'Pickup',
      slotId:'SLOT1'
    };
    const request=vi.fn()
      .mockResolvedValueOnce({
        scheduledPackageId:{
          amazonOrderId:'ORDER1',
          packageId:'PKG1'
        },
        packageTimeSlot:timeSlot
      })
      .mockResolvedValueOnce({
        scheduledPackageId:{
          amazonOrderId:'ORDER1',
          packageId:'PKG1'
        },
        packageTimeSlot:timeSlot
      });

    const service=new EasyShipService({request} as any);
    const result=await approved(()=>service.createScheduledPackage(
      'ATVPDKIKX0DER',
      {
        amazonOrderId:'ORDER1',
        marketplaceId:'ATVPDKIKX0DER',
        packageDetails:{
          packageTimeSlot:timeSlot
        }
      },
      true
    ));

    expect(result.verified).toBe(true);
    expect(request).toHaveBeenCalledTimes(2);
  });

  it('rejects body marketplace mismatch before network access',async()=>{
    const request=vi.fn();
    const service=new EasyShipService({request} as any);

    await expect(approved(()=>service.createScheduledPackage(
      'ATVPDKIKX0DER',
      {
        amazonOrderId:'ORDER1',
        marketplaceId:'OTHER',
        packageDetails:{
          packageTimeSlot:{slotId:'SLOT1'}
        }
      },
      true
    ))).rejects.toThrow(/marketplaceId does not match/);

    expect(request).not.toHaveBeenCalled();
  });

  it('requires every bulk order to be scheduled or explicitly rejected',async()=>{
    const request=vi.fn().mockResolvedValue({
      scheduledPackages:[
        {
          scheduledPackageId:{
            amazonOrderId:'ORDER1',
            packageId:'PKG1'
          }
        }
      ],
      rejectedOrders:[]
    });

    const service=new EasyShipService({request} as any);
    const result=await approved(()=>service.createScheduledPackageBulk(
      'ATVPDKIKX0DER',
      {
        marketplaceId:'ATVPDKIKX0DER',
        labelFormat:'PDF',
        orderScheduleDetailsList:[
          {amazonOrderId:'ORDER1'},
          {amazonOrderId:'ORDER2'}
        ]
      },
      true
    ));

    expect(result.verified).toBe(false);
    expect(result.mismatches?.join(' ')).toContain('ORDER2');
  });
});
