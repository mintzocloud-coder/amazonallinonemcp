import { z } from 'zod';

const address=z.object({
  addressLine1:z.string().min(1),
  addressLine2:z.string().optional(),
  addressLine3:z.string().optional(),
  city:z.string().optional(),
  countryCode:z.string().length(2),
  county:z.string().optional(),
  district:z.string().optional(),
  name:z.string().min(1),
  phoneNumber:z.string().optional(),
  postalCode:z.string().optional(),
  stateOrRegion:z.string().min(1)
}).strict();

const productAttribute=z.object({
  name:z.string().optional(),
  value:z.string().optional()
}).strict();

const prepInstruction=z.object({
  prepOwner:z.enum(['AMAZON','SELF']).optional(),
  prepType:z.string().min(1).optional()
}).strict();

const prepDetails=z.object({
  labelOwner:z.enum(['AMAZON','SELF']).optional(),
  prepCategory:z.enum([
    'ADULT','BABY','FC_PROVIDED','FRAGILE','GRANULAR',
    'HANGER','LIQUID','PERFORATED','SET','SHARP','SMALL',
    'TEXTILE','NO_PREP','UNKNOWN'
  ]).optional(),
  prepInstructions:z.array(prepInstruction).optional(),
  prepOwner:z.enum(['AMAZON','SELF']).optional()
}).strict();

const productQuantity=z.object({
  attributes:z.array(productAttribute).optional(),
  quantity:z.number().int().min(1),
  sku:z.string().min(1),
  expiration:z.string().datetime().optional(),
  prepDetails:prepDetails.optional()
}).strict();

const dimensions=z.object({
  height:z.number(),
  length:z.number(),
  unitOfMeasurement:z.enum(['INCHES','CENTIMETERS']),
  width:z.number()
}).strict();

const volume=z.object({
  unitOfMeasurement:z.enum(['CU_IN','CBM','CC']),
  volume:z.number()
}).strict();

const weight=z.object({
  unitOfMeasurement:z.enum(['POUNDS','KILOGRAMS']),
  weight:z.number()
}).strict();

const measurements=z.object({
  dimensions:dimensions.optional(),
  volume:volume.optional(),
  weight
}).strict();

const distributionPackage:z.ZodTypeAny=z.lazy(()=>z.object({
  contents:z.object({
    packages:z.array(distributionPackageQuantity).optional(),
    products:z.array(productQuantity).optional()
  }).strict(),
  measurements,
  type:z.enum(['CASE','PALLET'])
}).strict());

const distributionPackageQuantity:z.ZodTypeAny=z.lazy(()=>z.object({
  count:z.number().int().min(1),
  distributionPackage
}).strict());

const inboundPreferences=z.object({
  destinationRegion:z.string().min(1).optional()
}).strict();

const outboundPreference=z.object({
  orderPreference:z.literal('PARTIAL_ORDER'),
  orderPreferenceValue:z.enum(['SET','UNSET'])
}).strict();

const replenishmentProduct=z.object({
  attributes:z.array(productAttribute).optional(),
  quantity:z.number().int().min(1),
  sku:z.string().min(1)
}).strict();

export const awdInboundPackagesBodySchema=z.object({
  packagesToInbound:z.array(distributionPackageQuantity).min(1)
}).strict();

export const awdCreateInboundBodySchema=z.object({
  externalReferenceId:z.string().optional(),
  originAddress:address,
  packagesToInbound:z.array(distributionPackageQuantity).min(1),
  preferences:inboundPreferences.optional()
}).strict();

export const awdTransportBodySchema=z.object({
  trackingDetails:z.array(
    z.object({
      carrierCode:z.object({
        carrierCodeType:z.literal('SCAC').optional(),
        carrierCodeValue:z.string().optional()
      }).strict().optional(),
      bookingId:z.string().min(1)
    }).strict()
  )
}).strict();

export const awdCreateOutboundBodySchema=z.object({
  orderPreferences:z.array(outboundPreference).optional(),
  packagesToOutbound:z.array(distributionPackageQuantity).optional(),
  productsToOutbound:z.array(productQuantity).optional()
}).strict().refine(
  value =>
    (value.packagesToOutbound?.length??0)>0 ||
    (value.productsToOutbound?.length??0)>0,
  {
    message:
      'At least one of packagesToOutbound or productsToOutbound is required'
  }
);

export const awdCreateReplenishmentBodySchema=z.object({
  preferences:z.object({
    confirmation:z.enum(['AUTO','MANUAL']).optional()
  }).strict().optional(),
  products:z.array(replenishmentProduct).min(1)
}).strict();


export const awdUpdateInboundBodySchema=z.object({
  externalReferenceId:z.string().optional(),
  originAddress:address.optional(),
  packagesToInbound:z.array(distributionPackageQuantity).min(1).optional(),
  preferences:inboundPreferences.optional()
}).strict().refine(
  value=>Object.values(value).some(v=>v!==undefined),
  {message:'At least one mutable inbound-order field must be provided'}
);

export const awdUpdateOutboundBodySchema=z.object({
  orderPreferences:z.array(outboundPreference).optional(),
  packagesToOutbound:z.array(distributionPackageQuantity).optional(),
  productsToOutbound:z.array(productQuantity).optional()
}).strict().refine(
  value=>Object.values(value).some(v=>v!==undefined),
  {message:'At least one mutable outbound-order field must be provided'}
);
