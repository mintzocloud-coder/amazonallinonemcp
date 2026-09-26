import { assertExecutionAllowed } from '../core/policy.js';
import type { MessagingService } from './messaging.js';
import type { UploadsService } from './uploads.js';

export type MessagingAttachmentAction =
  | 'confirmCustomizationDetails'
  | 'legalDisclosure'
  | 'warranty'
  | 'digitalAccessKey'
  | 'invoice';

export interface MessagingAttachmentInput {
  fileName:string;
  contentBase64:string;
  contentType:string;
}

const ACTION_SUFFIX:Record<MessagingAttachmentAction,string>={
  confirmCustomizationDetails:'confirmCustomizationDetails',
  legalDisclosure:'legalDisclosure',
  warranty:'warranty',
  digitalAccessKey:'digitalAccessKey',
  invoice:'invoice'
};

function collectHrefs(value:unknown,out=new Set<string>()):Set<string> {
  if(Array.isArray(value)){
    for(const item of value)collectHrefs(item,out);
    return out;
  }
  if(!value||typeof value!=='object')return out;
  for(const [key,item] of Object.entries(value as Record<string,unknown>)){
    if(key==='href'&&typeof item==='string'){
      out.add(item);
      continue;
    }
    collectHrefs(item,out);
  }
  return out;
}

function normalizedActionUrl(
  href:string,
  marketplaceId:string
):URL {
  const url=new URL(href,'https://sellingpartnerapi-na.amazon.com');
  if(!url.searchParams.has('marketplaceIds')){
    url.searchParams.set('marketplaceIds',marketplaceId);
  }
  return url;
}

function expectedPath(
  amazonOrderId:string,
  action:MessagingAttachmentAction
):string {
  return (
    '/messaging/v1/orders/' +
    encodeURIComponent(amazonOrderId) +
    '/messages/' +
    ACTION_SUFFIX[action]
  );
}

function decodeBase64(value:string):Buffer {
  const normalized=value.replace(/\s+/g,'');
  if(
    !normalized ||
    !/^[A-Za-z0-9+/]*={0,2}$/.test(normalized) ||
    normalized.length%4!==0
  ){
    throw new Error('Attachment contentBase64 is not valid base64');
  }
  return Buffer.from(normalized,'base64');
}

export class MessagingAttachmentService {
  constructor(
    private readonly messaging:MessagingService,
    private readonly uploads:UploadsService
  ) {}

  async send(
    marketplaceId:string,
    amazonOrderId:string,
    action:MessagingAttachmentAction,
    messageBody:Record<string,unknown>,
    attachments:MessagingAttachmentInput[],
    approved=false
  ) {
    if(attachments.length<1||attachments.length>5){
      throw new Error('Messaging attachments must contain 1 to 5 files');
    }

    // Approval gate FIRST: every step below touches Amazon (action-discovery
    // read, file uploads, final send), so nothing may run before the owner
    // approves this mutating send.
    assertExecutionAllowed({
      risk:'high-risk-write',
      approved
    });

    const decoded=attachments.map(attachment=>({
      fileName:attachment.fileName,
      contentType:attachment.contentType,
      bytes:decodeBase64(attachment.contentBase64)
    }));

    const allowedActions=await this.messaging.getActionsForOrder(
      marketplaceId,
      amazonOrderId
    );

    const path=expectedPath(amazonOrderId,action);
    const hrefs=[...collectHrefs(allowedActions)];

    const discovered=hrefs
      .map(href=>normalizedActionUrl(href,marketplaceId))
      .find(url=>url.pathname===path);

    if(!discovered){
      throw new Error(
        `Amazon did not advertise messaging action ${action} for order ${amazonOrderId}`
      );
    }

    const uploaded=[];
    for(const attachment of decoded){
      const result=await this.uploads.createAndUpload(
        marketplaceId,
        {
          resource:path,
          content:attachment.bytes,
          contentType:attachment.contentType
        }
      );
      uploaded.push({
        uploadDestinationId:result.uploadDestinationId,
        fileName:attachment.fileName
      });
    }

    const body={
      ...messageBody,
      attachments:uploaded
    };

    const result=await this.messaging.sendAttachmentAction(
      marketplaceId,
      discovered.pathname + discovered.search,
      body,
      approved
    );

    return {
      sent:true,
      action,
      amazonOrderId,
      attachmentCount:uploaded.length,
      result
    };
  }
}
