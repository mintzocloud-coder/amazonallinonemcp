import { z } from 'zod';

const currency=z.object({
  value:z.number(),
  unit:z.string().length(3)
}).strict();

const address=z.object({
  name:z.string().min(1).max(50),
  addressLine1:z.string().min(1).max(60),
  addressLine2:z.string().min(1).max(60).optional(),
  addressLine3:z.string().min(1).max(60).optional(),
  companyName:z.string().optional(),
  stateOrRegion:z.string().min(1),
  city:z.string().min(1),
  countryCode:z.string().length(2),
  postalCode:z.string().min(1),
  email:z.string().max(64).optional(),
  phoneNumber:z.string().min(1).max(20).optional(),
  geocode:z.object({
    latitude:z.string().optional(),
    longitude:z.string().optional()
  }).strict().optional()
}).strict();

const dimensions=z.object({
  length:z.number(),
  width:z.number(),
  height:z.number(),
  unit:z.enum(['INCH','CENTIMETER'])
}).strict();

const weight=z.object({
  unit:z.enum(['GRAM','KILOGRAM','OUNCE','POUND']),
  value:z.number()
}).strict();

const dangerousGoods=z.object({
  unitedNationsRegulatoryId:z.string()
    .regex(/^(UN|ID|NA)[0-9]{4}$/)
    .optional(),
  transportationRegulatoryClass:z.string()
    .regex(/^[1-9](\.[1-9])?$/)
    .optional(),
  packingGroup:z.enum(['I','II','III']).optional(),
  packingInstruction:z.enum([
    'PI965_SECTION_IA','PI965_SECTION_IB','PI965_SECTION_II',
    'PI966_SECTION_I','PI966_SECTION_II',
    'PI967_SECTION_I','PI967_SECTION_II',
    'PI968_SECTION_IA','PI968_SECTION_IB',
    'PI969_SECTION_I','PI969_SECTION_II',
    'PI970_SECTION_I','PI970_SECTION_II'
  ]).optional()
}).strict();

const item=z.object({
  itemValue:currency.optional(),
  description:z.string().optional(),
  itemIdentifier:z.string().optional(),
  quantity:z.number().int(),
  weight:weight.optional(),
  liquidVolume:z.object({
    unit:z.enum(['ML','L','FL_OZ','GAL','PT','QT','C']),
    value:z.number()
  }).strict().optional(),
  isHazmat:z.boolean().optional(),
  dangerousGoodsDetails:dangerousGoods.optional(),
  productType:z.string().optional(),
  invoiceDetails:z.object({
    invoiceNumber:z.string().optional(),
    invoiceDate:z.string().datetime().optional()
  }).strict().optional(),
  serialNumbers:z.array(z.string()).optional(),
  directFulfillmentItemIdentifiers:z.object({
    lineItemID:z.string().min(1),
    pieceNumber:z.string().optional()
  }).strict().optional()
}).strict();

const charge=z.object({
  amount:currency.optional(),
  chargeType:z.enum(['TAX','DISCOUNT']).optional()
}).strict();

const packageSchema=z.object({
  dimensions,
  weight,
  insuredValue:currency,
  isHazmat:z.boolean().optional(),
  sellerDisplayName:z.string().optional(),
  charges:z.array(charge).optional(),
  packageClientReferenceId:z.string().min(1),
  items:z.array(item)
}).strict();

const channelDetails=z.object({
  channelType:z.enum(['AMAZON','EXTERNAL']),
  amazonOrderDetails:z.object({
    orderId:z.string().min(1)
  }).strict().optional(),
  amazonShipmentDetails:z.object({
    shipmentId:z.string().min(1)
  }).strict().optional()
}).strict().superRefine((value,ctx)=>{
  if(
    value.channelType==='AMAZON' &&
    !value.amazonOrderDetails &&
    !value.amazonShipmentDetails
  ){
    ctx.addIssue({
      code:z.ZodIssueCode.custom,
      message:
        'Amazon channel requires amazonOrderDetails or amazonShipmentDetails'
    });
  }
});

const requestedDocumentSpecification=z.object({
  format:z.enum(['PDF','PNG','ZPL']),
  size:z.object({
    width:z.number(),
    length:z.number(),
    unit:z.enum(['INCH','CENTIMETER'])
  }).strict(),
  dpi:z.number().int().optional(),
  pageLayout:z.string().optional(),
  needFileJoining:z.boolean(),
  requestedDocumentTypes:z.array(
    z.enum(['PACKSLIP','LABEL','RECEIPT','CUSTOM_FORM'])
  ).min(1),
  requestedLabelCustomization:z.object({
    requestAttributes:z.array(
      z.enum([
        'PACKAGE_CLIENT_REFERENCE_ID',
        'SELLER_DISPLAY_NAME',
        'COLLECT_ON_DELIVERY_AMOUNT'
      ])
    ).optional()
  }).strict().optional()
}).strict();

const valueAddedServices=z.array(
  z.object({
    id:z.string().min(1),
    amount:currency.optional()
  }).strict()
);

const taxDetails=z.array(
  z.object({
    taxType:z.literal('GST'),
    taxRegistrationNumber:z.string().min(1)
  }).strict()
);

const accessPointDetails=z.object({
  accessPointId:z.string().optional()
}).strict();

const clientReferenceDetails=z.array(
  z.object({
    clientReferenceType:z.enum([
      'IntegratorShipperId',
      'IntegratorMerchantId'
    ]),
    clientReferenceId:z.string().min(1)
  }).strict()
);

const carrierAccounts=z.array(
  z.object({
    carrierAccountId:z.string().min(1),
    carrierId:z.string().min(1)
  }).strict()
);

const shipperInstruction=z.object({
  deliveryNotes:z.string().max(256).optional()
}).strict();

export const shippingRatesBodySchema=z.object({
  shipTo:address.optional(),
  shipFrom:address,
  returnTo:address.optional(),
  shipDate:z.string().datetime().optional(),
  shipperInstruction:shipperInstruction.optional(),
  packages:z.array(packageSchema).min(1),
  valueAddedServices:z.object({
    collectOnDelivery:z.object({
      amount:currency
    }).strict().optional()
  }).strict().optional(),
  taxDetails:taxDetails.optional(),
  channelDetails,
  clientReferenceDetails:clientReferenceDetails.optional(),
  shipmentType:z.enum(['FORWARD','RETURNS']).optional(),
  destinationAccessPointDetails:accessPointDetails.optional(),
  carrierAccounts:carrierAccounts.optional()
}).strict();

export const shippingPurchaseBodySchema=z.object({
  requestToken:z.string().min(1),
  rateId:z.string().min(1),
  requestedDocumentSpecification,
  requestedValueAddedServices:valueAddedServices.optional(),
  additionalInputs:z.record(z.unknown()).optional()
}).strict();

export const shippingDirectPurchaseBodySchema=z.object({
  shipTo:address.optional(),
  shipFrom:address.optional(),
  returnTo:address.optional(),
  packages:z.array(packageSchema).optional(),
  channelDetails,
  labelSpecifications:requestedDocumentSpecification.optional()
}).strict();

export const shippingOneClickBodySchema=z.object({
  shipTo:address.optional(),
  shipFrom:address,
  returnTo:address.optional(),
  shipDate:z.string().datetime().optional(),
  goodsOwner:z.object({
    merchantId:z.string().min(1)
  }).strict().optional(),
  packages:z.array(packageSchema).min(1),
  valueAddedServicesDetails:valueAddedServices.optional(),
  taxDetails:taxDetails.optional(),
  channelDetails,
  labelSpecifications:requestedDocumentSpecification,
  serviceSelection:z.object({
    serviceId:z.array(z.string().min(1)).min(1)
  }).strict(),
  shipperInstruction:shipperInstruction.optional(),
  destinationAccessPointDetails:accessPointDetails.optional()
}).strict();

export const shippingCarrierAccountsBodySchema=z.object({
  clientReferenceDetails:clientReferenceDetails.optional()
}).strict();
