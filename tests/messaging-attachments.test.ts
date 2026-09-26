import { describe, expect, it, vi } from 'vitest';
import { MessagingAttachmentService } from '../src/domains/messaging-attachments.js';
import { withApprovalGrant } from '../src/security/approval.js';

function grant(){
  return {
    approvalId:'msg-attach-test',
    toolName:'send_messaging_action_with_attachments',
    sellerId:'SELLER1',
    scopeId:'ATVPDKIKX0DER',
    marketplaceId:'ATVPDKIKX0DER',
    expiresAt:Math.floor(Date.now()/1000)+60
  };
}

describe('MessagingAttachmentService',()=>{
  it('uses only an Amazon-advertised attachment action and injects uploadDestinationId',async()=>{
    const messaging={
      getActionsForOrder:vi.fn().mockResolvedValue({
        links:{
          actions:[
            {
              href:'/messaging/v1/orders/ORDER-1/messages/legalDisclosure?marketplaceIds=ATVPDKIKX0DER'
            }
          ]
        }
      }),
      sendAttachmentAction:vi.fn().mockResolvedValue({ok:true})
    };
    const uploads={
      createAndUpload:vi.fn().mockResolvedValue({
        uploadDestinationId:'DEST-1'
      })
    };

    const service=new MessagingAttachmentService(messaging as any,uploads as any);
    const result=await withApprovalGrant(grant(),()=>service.send(
      'ATVPDKIKX0DER',
      'ORDER-1',
      'legalDisclosure',
      {},
      [{
        fileName:'invoice.pdf',
        contentBase64:Buffer.from('file').toString('base64'),
        contentType:'application/pdf'
      }],
      true
    ));

    expect(result.sent).toBe(true);
    expect(uploads.createAndUpload).toHaveBeenCalledWith(
      'ATVPDKIKX0DER',
      expect.objectContaining({
        resource:'/messaging/v1/orders/ORDER-1/messages/legalDisclosure',
        contentType:'application/pdf'
      })
    );
    expect(messaging.sendAttachmentAction).toHaveBeenCalledWith(
      'ATVPDKIKX0DER',
      '/messaging/v1/orders/ORDER-1/messages/legalDisclosure?marketplaceIds=ATVPDKIKX0DER',
      {
        attachments:[{
          uploadDestinationId:'DEST-1',
          fileName:'invoice.pdf'
        }]
      },
      true
    );
  });

  it('refuses to upload when Amazon did not advertise the requested action',async()=>{
    const messaging={
      getActionsForOrder:vi.fn().mockResolvedValue({
        links:[{
          href:'/messaging/v1/orders/ORDER-1/messages/confirmOrderDetails?marketplaceIds=ATVPDKIKX0DER'
        }]
      }),
      sendAttachmentAction:vi.fn()
    };
    const uploads={createAndUpload:vi.fn()};
    const service=new MessagingAttachmentService(messaging as any,uploads as any);

    // Approval is granted so the test reaches the advertised-action check;
    // without approval the gate fires first (see next test).
    await expect(withApprovalGrant(grant(),()=>service.send(
      'ATVPDKIKX0DER',
      'ORDER-1',
      'warranty',
      {},
      [{
        fileName:'warranty.pdf',
        contentBase64:Buffer.from('file').toString('base64'),
        contentType:'application/pdf'
      }],
      true
    ))).rejects.toThrow(/did not advertise/);

    expect(uploads.createAndUpload).not.toHaveBeenCalled();
    expect(messaging.sendAttachmentAction).not.toHaveBeenCalled();
  });

  it('touches nothing on Amazon before runtime approval',async()=>{
    const messaging={
      getActionsForOrder:vi.fn().mockResolvedValue({
        href:'/messaging/v1/orders/ORDER-1/messages/invoice?marketplaceIds=ATVPDKIKX0DER'
      }),
      sendAttachmentAction:vi.fn()
    };
    const uploads={
      createAndUpload:vi.fn().mockResolvedValue({
        uploadDestinationId:'DEST-1'
      })
    };
    const service=new MessagingAttachmentService(messaging as any,uploads as any);

    // No approval grant: the gate must fire before action discovery, file
    // uploads, and the final send — zero Amazon touches.
    await expect(service.send(
      'ATVPDKIKX0DER',
      'ORDER-1',
      'invoice',
      {},
      [{
        fileName:'invoice.pdf',
        contentBase64:Buffer.from('file').toString('base64'),
        contentType:'application/pdf'
      }],
      true
    )).rejects.toThrow(/Runtime owner approval required/);

    expect(messaging.getActionsForOrder).not.toHaveBeenCalled();
    expect(uploads.createAndUpload).not.toHaveBeenCalled();
    expect(messaging.sendAttachmentAction).not.toHaveBeenCalled();
  });
});
