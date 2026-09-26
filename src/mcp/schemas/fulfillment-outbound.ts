import { z } from 'zod';

// v2026-07-04 money shape: {currencyCode, amount} (was {currencyCode, value})
const money=z.object({
  currencyCode:z.string().length(3),
  amount:z.string().min(1)
}).strict();

const address=z.object({
  name:z.string().min(1),
  addressLine1:z.string().min(1),
  addressLine2:z.string().optional(),
  addressLine3:z.string().optional(),
  city:z.string().optional(),
  districtOrCounty:z.string().optional(),
  stateOrRegion:z.string().optional(),
  postalCode:z.string().min(1),
  countryCode:z.string().length(2),
  phone:z.string().optional(),
  email:z.string().email().optional()
}).strict();

// Carried over from v2020-07-01 deliveryPreferences.dropOffLocation; the
// migration guide maps it to destination.dropOffLocation without re-documenting
// the shape, so the legacy values are kept as-is.
const dropOffLocation=z.object({
  type:z.enum([
    'FRONT_DOOR',
    'DELIVERY_BOX',
    'GAS_METER_BOX',
    'BICYCLE_BASKET',
    'GARAGE',
    'RECEPTIONIST',
    'FALLBACK_NEIGHBOR_DELIVERY',
    'DO_NOT_LEAVE_UNATTENDED'
  ]),
  attributes:z.record(z.string()).optional()
}).strict();

const fulfillmentServiceLevel=z.object({
  // Documented values include STANDARD and EXPEDITED; kept open so new
  // service tiers Amazon adds later are not rejected.
  serviceTiers:z.array(z.string().min(1)).min(1)
}).strict();

const fulfillmentServices=z.object({
  packaging:z.object({
    // Documented option: UNBRANDED
    packagingOption:z.string().min(1)
  }).strict().optional()
}).strict();

const fulfillmentConfiguration=z.object({
  serviceLevel:fulfillmentServiceLevel.optional(),
  action:z.enum(['SHIP','HOLD']).optional(),
  // Documented policy: FILL_ALL_AVAILABLE; kept open for other policies.
  policy:z.string().min(1).optional(),
  services:fulfillmentServices.optional()
}).strict();

const destination=z.object({
  deliveryAddress:address,
  deliveryNotes:z.string().max(250).optional(),
  dropOffLocation:dropOffLocation.optional()
}).strict();

const origin=z.object({
  countryCode:z.string().length(2)
}).strict();

const productIdentifier=z.object({
  amazonSku:z.string().min(1)
}).strict();

const lineItemAmount=z.object({
  unit:z.string().min(1),
  value:z.string().min(1)
}).strict();

const lineItemBase=z.object({
  lineItemId:z.string().min(1).max(50),
  product:z.object({
    productIdentifier,
    perUnitDeclaredValue:money.optional()
  }).strict(),
  amount:lineItemAmount
}).strict();

const previewLineItem=z.object({
  product:z.object({
    productIdentifier,
    perUnitDeclaredValue:money.optional()
  }).strict(),
  amount:lineItemAmount
}).strict();

export const fulfillmentPreviewBodySchema=z.object({
  channel:z.string().min(1).optional(),
  fulfillmentConfiguration:fulfillmentConfiguration.optional(),
  destination:z.object({
    deliveryAddress:address
  }).strict(),
  origin,
  excludeEstimatedFees:z.boolean().optional(),
  lineItems:z.array(previewLineItem).min(1).max(100)
}).strict();

export const createFulfillmentOrderBodySchema=z.object({
  orderId:z.string().min(1).max(40),
  channel:z.string().min(1).optional(),
  fulfillmentConfiguration:fulfillmentConfiguration.optional(),
  destination,
  origin,
  lineItems:z.array(lineItemBase).min(1).max(100)
}).strict();

// v2026-07-04 legacy operation (createFulfillmentReturn is deprecated with no
// replacement); the v2020-07-01 body shape is kept unchanged.
export const createFulfillmentReturnBodySchema=z.object({
  items:z.array(
    z.object({
      sellerReturnItemId:z.string().min(1).max(80),
      sellerFulfillmentOrderItemId:z.string().min(1),
      amazonShipmentId:z.string().min(1),
      returnReasonCode:z.string().min(1),
      returnComment:z.string().max(1000).optional()
    }).strict()
  ).min(1)
}).strict();
