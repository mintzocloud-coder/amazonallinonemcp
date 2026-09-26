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


const inboundItemInput=z.object({
  expiration:isoDate.optional(),
  labelOwner:z.enum(['AMAZON','SELLER','NONE']),
  manufacturingLotCode:z.string().min(1).max(256).optional(),
  msku:z.string().min(1).max(255),
  prepOwner:z.enum(['AMAZON','SELLER','NONE']),
  quantity:z.number().int().min(1).max(500000)
}).strict();

const inboundSourceAddress=z.object({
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

export const fbaCreateInboundPlanBodySchema=z.object({
  destinationMarketplaces:z.array(
    z.string().min(1).max(20)
  ).length(1),
  items:z.array(inboundItemInput).min(1).max(2000),
  name:z.string().min(1).max(40).optional(),
  sourceAddress:inboundSourceAddress
}).strict();

export const fbaGeneratePlacementOptionsBodySchema=z.object({
  customPlacement:z.array(
    z.object({
      items:z.array(inboundItemInput).min(1).max(2000),
      warehouseId:z.string().min(1).max(1024)
    }).strict()
  ).optional()
}).strict();

const freightClass=z.enum([
  'NONE','FC_50','FC_55','FC_60','FC_65','FC_70','FC_77_5',
  'FC_85','FC_92_5','FC_100','FC_110','FC_125','FC_150',
  'FC_175','FC_200','FC_250','FC_300','FC_400','FC_500'
]);

const transportationContact=z.object({
  email:z.string().min(1).max(1024).optional(),
  name:z.string().min(1).max(50),
  phoneNumber:z.string().min(1).max(20)
}).strict();

const palletInput=z.object({
  dimensions:dimensions.optional(),
  quantity:z.number().int().min(1).max(10000),
  stackability:z.enum(['STACKABLE','NON_STACKABLE']).optional(),
  weight:weight.optional()
}).strict();

export const fbaGenerateTransportationOptionsBodySchema=z.object({
  placementOptionId:z.string().regex(/^[a-zA-Z0-9-]{38}$/),
  shipmentTransportationConfigurations:z.array(
    z.object({
      contactInformation:transportationContact.optional(),
      freightInformation:z.object({
        declaredValue:currency.optional(),
        freightClass:freightClass.optional()
      }).strict().optional(),
      pallets:z.array(palletInput).optional(),
      readyToShipWindow:z.object({
        start:z.string().datetime()
      }).strict(),
      shipmentId:z.string().regex(/^[a-zA-Z0-9-]{38}$/)
    }).strict()
  ).min(1)
}).strict();

export const fbaConfirmTransportationOptionsBodySchema=z.object({
  transportationSelections:z.array(
    z.object({
      contactInformation:transportationContact.optional(),
      shipmentId:z.string().regex(/^[a-zA-Z0-9-]{38}$/),
      transportationOptionId:z.string().regex(/^[a-zA-Z0-9-]{38}$/)
    }).strict()
  ).min(1)
}).strict();

export const fbaCreateMarketplaceItemLabelsBodySchema=z.object({
  height:z.number().min(25).max(100).optional(),
  labelType:z.enum([
    'STANDARD_FORMAT',
    'THERMAL_PRINTING'
  ]),
  localeCode:z.string()
    .regex(/^[a-z]{2}_[A-Z]{2}$/)
    .default('en_US'),
  marketplaceId:z.string().min(1).max(20),
  mskuQuantities:z.array(
    z.object({
      msku:z.string().min(1).max(255),
      quantity:z.number().int().min(1).max(10000)
    }).strict()
  ).min(1).max(100),
  pageType:z.enum([
    'A4_21','A4_24','A4_24_64x33','A4_24_66x35',
    'A4_24_70x36','A4_24_70x37','A4_24i','A4_27',
    'A4_40_52x29','A4_44_48x25','Letter_30'
  ]).optional(),
  width:z.number().min(25).max(100).optional()
}).strict();
