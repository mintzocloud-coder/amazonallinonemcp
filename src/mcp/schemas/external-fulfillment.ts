import { z } from 'zod';

const decimalString=z.string()
  .refine(value=>{
    const n=Number(value);
    return Number.isFinite(n)&&n>0;
  },{message:'Expected a positive decimal string'});

const lineItem=z.object({
  id:z.string().min(1),
  quantity:z.number().int().optional()
}).strict();

const dimension=z.object({
  value:decimalString,
  dimensionUnit:z.enum(['CM','M','IN'])
}).strict();

const dimensions=z.object({
  length:dimension,
  width:dimension,
  height:dimension
}).strict();

const weight=z.object({
  value:decimalString,
  weightUnit:z.enum(['G','KG','LB','OZ'])
}).strict();

const amount=z.object({
  value:z.string().min(1),
  currencyCode:z.string().length(3)
}).strict();

const packageLineItem=z.object({
  packageLineItemId:z.string().min(1),
  quantity:z.number().int(),
  serialNumbers:z.array(z.string()).optional(),
  pieces:z.number().int().min(1).optional(),
  countryOfOrigin:z.string().length(2).optional(),
  itemValue:amount.optional()
}).strict();

export const externalShipmentAcknowledgementBodySchema=z.object({
  referenceId:z.string().optional(),
  lineItems:z.array(
    z.object({
      lineItem,
      reason:z.enum([
        'OUT_OF_STOCK',
        'CUSTOMER_REQUESTED'
      ]).optional()
    }).strict()
  )
}).strict();

export const externalPackageBodySchema=z.object({
  id:z.string().min(1),
  dimensions,
  weight,
  hazmatLabels:z.array(z.string()).optional(),
  packageLineItems:z.array(packageLineItem),
  status:z.enum([
    'CREATED',
    'PICKUP_SLOT_RETRIEVED',
    'INVOICE_GENERATED',
    'SHIPLABEL_GENERATED',
    'SHIPPED',
    'DELIVERED',
    'CANCELLED'
  ]).optional(),
  packageHandlingRequirements:z.enum([
    'NORMAL',
    'FRAGILE'
  ]).optional()
}).strict();

export const externalPackagesBodySchema=z.object({
  packages:z.array(externalPackageBodySchema).min(1)
}).strict();

export const externalPackageDeliveryStatusBodySchema=z.object({
  status:z.enum([
    'CREATED',
    'PICKUP_SLOT_RETRIEVED',
    'INVOICE_GENERATED',
    'SHIPLABEL_GENERATED',
    'SHIPPED',
    'DELIVERED'
  ]).optional(),
  subStatus:z.enum([
    'OUT_FOR_DELIVERY',
    'DELIVERED',
    'NOT_DELIVERED',
    'UNDELIVERABLE'
  ]).optional(),
  reason:z.string().max(128).optional()
}).strict().refine(
  value =>
    value.status!==undefined ||
    value.subStatus!==undefined ||
    value.reason!==undefined,
  {message:'At least one package delivery-status field is required'}
);

export const externalBatchInventoryBodySchema=z.object({
  requests:z.array(
    z.object({
      uri:z.string().min(1),
      method:z.enum(['GET','POST']),
      body:z.object({
        clientSequenceNumber:z.number().int().optional(),
        quantity:z.number().int().optional(),
        marketplaceAttributes:z.object({
          channelName:z.enum(['FBA','MFN','DF']).optional(),
          marketplaceId:z.string().min(1).optional()
        }).strict().optional()
      }).strict().optional()
    }).strict()
  ).min(1).max(10)
}).strict();

export const externalShipLabelsBodySchema=z.object({
  packageIds:z.array(z.string().min(1)).min(1).max(50),
  courierSupportedAttributes:z.object({
    carrierName:z.string().min(1),
    trackingId:z.string().min(1)
  }).strict().optional()
}).strict();
