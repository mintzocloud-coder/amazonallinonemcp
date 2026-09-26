import { z } from 'zod';

const isoDate=z.string().regex(
  /^([0-9]{4})-(0[1-9]|1[0-2])-(0[1-9]|[1-2][0-9]|3[0-1])$/
);

const addressInput=z.object({
  addressLine1:z.string().min(1).max(180),
  addressLine2:z.string().min(1).max(60).optional(),
  city:z.string().min(1).max(30),
  companyName:z.string().min(1).max(50).optional(),
  countryCode:z.string().regex(/^[A-Z]{2}$/),
  districtOrCounty:z.string().min(1).max(50).optional(),
  email:z.string().min(1).max(1024).optional(),
  name:z.string().min(1).max(50),
  phoneNumber:z.string().min(1).max(20),
  postalCode:z.string().min(1).max(32),
  stateOrProvinceCode:z.string().min(1).max(64).optional()
}).strict();

const itemInput=z.object({
  expiration:isoDate.optional(),
  labelOwner:z.enum(['AMAZON','SELLER','NONE']),
  manufacturingLotCode:z.string().min(1).max(256).optional(),
  msku:z.string().min(1).max(255),
  prepOwner:z.enum(['AMAZON','SELLER','NONE']),
  quantity:z.number().int().min(1).max(500000)
}).strict();

const dimensions=z.object({
  height:z.number().min(0).max(100000),
  length:z.number().min(0).max(100000),
  unitOfMeasurement:z.enum(['IN','CM']),
  width:z.number().min(0).max(100000)
}).strict();

const weight=z.object({
  unit:z.enum(['LB','KG']),
  value:z.number().min(0).max(100000)
}).strict();

const boxInput=z.object({
  contentInformationSource:z.enum([
    'BOX_CONTENT_PROVIDED',
    'MANUAL_PROCESS',
    'BARCODE_2D'
  ]),
  dimensions,
  items:z.array(itemInput).optional(),
  quantity:z.number().int().min(1).max(10000),
  weight
}).strict();

const packageGrouping=z.object({
  boxes:z.array(boxInput).min(1).max(5000),
  packingGroupId:z.string()
    .regex(/^[a-zA-Z0-9-]{38}$/)
    .optional(),
  shipmentId:z.string()
    .regex(/^[a-zA-Z0-9-]{38}$/)
    .optional()
}).strict().refine(
  value =>
    Boolean(value.packingGroupId) !==
    Boolean(value.shipmentId),
  {
    message:
      'Exactly one of packingGroupId or shipmentId must be provided'
  }
);

const prepCategory=z.enum([
  'ADULT','BABY','FC_PROVIDED','FRAGILE','GRANULAR',
  'HANGER','LIQUID','PERFORATED','SET','SHARP','SMALL',
  'TEXTILE','UNKNOWN','NONE'
]);

const prepType=z.enum([
  'ITEM_BLACK_SHRINKWRAP',
  'ITEM_BLANKSTK',
  'ITEM_BOXING',
  'ITEM_BUBBLEWRAP',
  'ITEM_CAP_SEALING',
  'ITEM_DEBUNDLE',
  'ITEM_HANG_GARMENT',
  'ITEM_LABELING',
  'ITEM_NO_PREP',
  'ITEM_POLYBAGGING',
  'ITEM_RMOVHANG',
  'ITEM_SETCREAT',
  'ITEM_SETSTK',
  'ITEM_SIOC',
  'ITEM_SUFFOSTK',
  'ITEM_TAPING'
]);

const currency=z.object({
  amount:z.number(),
  code:z.string().length(3)
}).strict();

const taxRate=z.object({
  cessRate:z.number().optional(),
  gstRate:z.number().optional(),
  taxType:z.string().min(1).optional()
}).strict();

export const fbaSetPackingInformationBodySchema=z.object({
  packageGroupings:z.array(packageGrouping).min(1)
}).strict();

export const fbaSetPrepDetailsBodySchema=z.object({
  marketplaceId:z.string().min(1).max(20),
  mskuPrepDetails:z.array(
    z.object({
      msku:z.string().min(1).max(255),
      prepCategory,
      prepTypes:z.array(prepType)
    }).strict()
  ).min(1).max(100)
}).strict();

export const fbaUpdateComplianceBodySchema=z.object({
  msku:z.string().min(1).max(255),
  taxDetails:z.object({
    declaredValue:currency.optional(),
    hsnCode:z.string().min(1).max(1024).optional(),
    taxRates:z.array(taxRate).optional()
  }).strict()
}).strict();

export const fbaSourceAddressBodySchema=z.object({
  address:addressInput
}).strict();

const spdTrackingItem=z.object({
  boxId:z.string().min(1).max(1024),
  trackingId:z.string().min(1).max(64)
}).strict();

export const fbaTrackingDetailsBodySchema=z.object({
  trackingDetails:z.object({
    ltlTrackingDetail:z.object({
      billOfLadingNumber:z.string().min(1).max(1024).optional(),
      freightBillNumber:z.array(
        z.string()
          .min(1)
          .max(64)
          .regex(/^[a-zA-Z0-9-._ ]*$/)
      ).min(1).max(1)
    }).strict().optional(),
    spdTrackingDetail:z.object({
      spdTrackingItems:z.array(spdTrackingItem)
    }).strict().optional()
  }).strict().refine(
    value =>
      Boolean(value.ltlTrackingDetail) !==
      Boolean(value.spdTrackingDetail),
    {
      message:
        'Exactly one of ltlTrackingDetail or spdTrackingDetail must be provided'
    }
  )
}).strict();

export const fbaPlanNameSchema=z.string().min(1).max(40);
export const fbaShipmentNameSchema=z.string().min(1).max(100);
