import { describe, expect, it, vi } from 'vitest';
import { NotificationSubscriptionsService } from '../src/domains/notification-subscriptions.js';
import { withApprovalGrant } from '../src/security/approval.js';

function approved<T>(fn:()=>T):T {
  return withApprovalGrant({
    approvalId:'notification-subscription-test',
    toolName:'test',
    sellerId:'SELLER1',
    scopeId:'ATVPDKIKX0DER',
    marketplaceId:'ATVPDKIKX0DER',
    expiresAt:Math.floor(Date.now()/1000)+60
  },fn);
}

describe('Notification subscription verification',()=>{
  it('finds created filtered subscription on a later page',async()=>{
    const request=vi.fn()
      .mockResolvedValueOnce({
        payload:{
          subscriptionId:'SUB2',
          destinationId:'DEST1',
          payloadVersion:'1.0',
          processingDirective:{
            filterExpression:'eventFilter.ASIN = "B000000001"'
          }
        }
      })
      .mockResolvedValueOnce({
        payload:{
          subscriptions:[
            {
              subscriptionId:'SUB1',
              destinationId:'DEST1',
              payloadVersion:'1.0'
            }
          ],
          nextToken:'NEXT'
        }
      })
      .mockResolvedValueOnce({
        payload:{
          subscriptions:[
            {
              subscriptionId:'SUB2',
              destinationId:'DEST1',
              payloadVersion:'1.0',
              processingDirective:{
                filterExpression:'eventFilter.ASIN = "B000000001"'
              }
            }
          ]
        }
      });

    const service=new NotificationSubscriptionsService({request} as any);
    const result=await approved(()=>service.create(
      'ATVPDKIKX0DER',
      {
        notificationType:'ANY_OFFER_CHANGED',
        destinationId:'DEST1',
        filterExpression:'eventFilter.ASIN = "B000000001"',
        approved:true
      }
    ));

    expect(result.verified).toBe(true);
    expect(result.readBack.pagesSearched).toBe(2);
  });

  it('verifies deleted subscription after exhausting pages without it',async()=>{
    const request=vi.fn()
      .mockResolvedValueOnce({})
      .mockResolvedValueOnce({
        payload:{
          subscriptions:[
            {
              subscriptionId:'OTHER',
              destinationId:'DEST1',
              payloadVersion:'1.0'
            }
          ]
        }
      });

    const service=new NotificationSubscriptionsService({request} as any);
    const result=await approved(()=>service.delete(
      'ATVPDKIKX0DER',
      'ANY_OFFER_CHANGED',
      'SUB1',
      true
    ));

    expect(result.verified).toBe(true);
    expect(result.readBack.exhausted).toBe(true);
  });
});
