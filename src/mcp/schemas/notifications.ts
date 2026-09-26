import { z } from 'zod';

export const notificationDestinationBodySchema=z.object({
  name:z.string().min(1),
  resourceSpecification:z.object({
    sqs:z.object({
      arn:z.string()
        .max(1000)
        .regex(/^arn:aws:sqs:\S+:\S+:\S+/)
    }).strict().optional(),
    eventBridge:z.object({
      region:z.string().min(1),
      accountId:z.string().min(1)
    }).strict().optional()
  }).strict().refine(
    value =>
      Boolean(value.sqs) !== Boolean(value.eventBridge),
    {
      message:
        'Exactly one destination resource type (sqs or eventBridge) is required'
    }
  )
}).strict();
