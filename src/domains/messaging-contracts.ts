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

const attachmentOnly=new Set([
  'legalDisclosure',
  'warranty',
  'invoice'
]);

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
