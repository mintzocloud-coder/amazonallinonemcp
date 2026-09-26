import { z } from 'zod';

const textBody=(max:number)=>z.object({
  text:z.string().min(1).max(max).optional()
}).strict();

export const messagingGenericBodySchema=z.object({
  text:z.string().min(1).max(2000).optional()
}).strict();

const byAction:Record<string,z.ZodTypeAny>={
  confirmCustomizationDetails:textBody(800),
  confirmDeliveryDetails:textBody(2000),
  confirmOrderDetails:textBody(2000),
  confirmServiceDetails:textBody(2000),
  digitalAccessKey:textBody(400),
  unexpectedProblem:textBody(2000)
};

const attachment=z.object({
  uploadDestinationId:z.string().min(1),
  fileName:z.string().min(1).max(255)
}).strict();

const attachmentOnly=new Set([
  'legalDisclosure',
  'warranty',
  'invoice'
]);

const attachmentSchemas:Record<string,z.ZodTypeAny>={
  confirmCustomizationDetails:z.object({
    text:z.string().min(1).max(800).optional(),
    attachments:z.array(attachment).min(1).max(5)
  }).strict(),
  legalDisclosure:z.object({
    attachments:z.array(attachment).min(1).max(5)
  }).strict(),
  warranty:z.object({
    attachments:z.array(attachment).min(1).max(5),
    coverageStartDate:z.string().datetime().optional(),
    coverageEndDate:z.string().datetime().optional()
  }).strict(),
  digitalAccessKey:z.object({
    text:z.string().min(1).max(400).optional(),
    attachments:z.array(attachment).min(1).max(5)
  }).strict(),
  invoice:z.object({
    attachments:z.array(attachment).min(1).max(5)
  }).strict()
};

export function validateGenericMessagingBody(
  actionName:string,
  body:unknown
):Record<string,unknown> {
  if(attachmentOnly.has(actionName)){
    throw new Error(
      'This Messaging action requires the dedicated send_messaging_action_with_attachments workflow'
    );
  }

  const schema=byAction[actionName];
  if(!schema){
    throw new Error(
      'Unsupported Messaging action for the generic text-only workflow: '+
      actionName
    );
  }

  return schema.parse(body) as Record<string,unknown>;
}


export function validateAttachmentMessagingBody(
  actionName:string,
  body:unknown
):Record<string,unknown> {
  const schema=attachmentSchemas[actionName];
  if(!schema){
    throw new Error(
      'Unsupported Messaging action for the attachment workflow: '+
      actionName
    );
  }
  return schema.parse(body) as Record<string,unknown>;
}
