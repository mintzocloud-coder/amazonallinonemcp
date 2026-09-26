import { z } from 'zod';

const money=z.object({
  currencyCode:z.string().length(3),
  value:z.string().min(1)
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
  phone:z.string().optional()
}).strict();

const shippingSpeed=z.enum([
  'Standard',
  'Expedited',
  'Priority',
  'ScheduledDelivery'
]);

const featureSettings=z.object({
  featureName:z.string().min(1).optional(),
  featureFulfillmentPolicy:z.enum([
    'Required',
    'NotRequired'
  ]).optional()
}).strict();

const previewItem=z.object({
  sellerSku:z.string().min(1).max(50),
  quantity:z.number().int().min(1),
  perUnitDeclaredValue:money.optional(),
  sellerFulfillmentOrderItemId:z.string().min(1).max(50)
}).strict();

const createItem=z.object({
  sellerSku:z.string().min(1).max(50),
  sellerFulfillmentOrderItemId:z.string().min(1).max(50),
  quantity:z.number().int().min(1),
  giftMessage:z.string().max(512).optional(),
  displayableComment:z.string().max(250).optional(),
  fulfillmentNetworkSku:z.string().optional(),
  perUnitDeclaredValue:money.optional(),
  perUnitPrice:money.optional(),
  perUnitTax:money.optional()
}).strict();

const updateItem=z.object({
  sellerSku:z.string().optional(),
  sellerFulfillmentOrderItemId:z.string().min(1).max(50),
  quantity:z.number().int().min(1),
  giftMessage:z.string().max(512).optional(),
  displayableComment:z.string().max(250).optional(),
  fulfillmentNetworkSku:z.string().optional(),
  orderItemDisposition:z.string().optional(),
  perUnitDeclaredValue:money.optional(),
  perUnitPrice:money.optional(),
  perUnitTax:money.optional()
}).strict();

const deliveryWindow=z.object({
  startDate:z.string().datetime(),
  endDate:z.string().datetime()
}).strict();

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

const deliveryPreferences=z.object({
  deliveryInstructions:z.string().max(250).optional(),
  dropOffLocation:dropOffLocation.optional()
}).strict();

const codSettings=z.object({
  isCodRequired:z.boolean(),
  codCharge:money.optional(),
  codChargeTax:money.optional(),
  shippingCharge:money.optional(),
  shippingChargeTax:money.optional()
}).strict();

const paymentInformation=z.object({
  paymentTransactionId:z.string().min(1),
  paymentMode:z.string().min(1),
  paymentDate:z.string().datetime()
}).strict();

export const fulfillmentPreviewBodySchema=z.object({
  marketplaceId:z.string().min(1).optional(),
  address,
  items:z.array(previewItem).min(1).max(100),
  shippingSpeedCategories:z.array(shippingSpeed).optional(),
  includeCODFulfillmentPreview:z.boolean().optional(),
  includeDeliveryWindows:z.boolean().optional(),
  featureConstraints:z.array(featureSettings).optional()
}).strict();

export const createFulfillmentOrderBodySchema=z.object({
  marketplaceId:z.string().min(1).optional(),
  sellerFulfillmentOrderId:z.string().min(1).max(40),
  displayableOrderId:z.string().min(1).max(40),
  displayableOrderDate:z.string().datetime(),
  displayableOrderComment:z.string().max(750),
  shippingSpeedCategory:shippingSpeed,
  deliveryWindow:deliveryWindow.optional(),
  destinationAddress:address,
  deliveryPreferences:deliveryPreferences.optional(),
  fulfillmentAction:z.enum(['Ship','Hold']).optional(),
  fulfillmentPolicy:z.enum([
    'FillOrKill',
    'FillAll',
    'FillAllAvailable'
  ]).optional(),
  codSettings:codSettings.optional(),
  shipFromCountryCode:z.string().length(2).optional(),
  notificationEmails:z.array(
    z.string().email().max(64)
  ).optional(),
  featureConstraints:z.array(featureSettings).optional(),
  items:z.array(createItem).min(1).max(100),
  paymentInformation:z.array(paymentInformation).optional()
}).strict();

export const updateFulfillmentOrderBodySchema=z.object({
  marketplaceId:z.string().min(1).optional(),
  displayableOrderId:z.string().max(40).optional(),
  displayableOrderDate:z.string().datetime().optional(),
  displayableOrderComment:z.string().max(750).optional(),
  shippingSpeedCategory:shippingSpeed.optional(),
  destinationAddress:address.optional(),
  fulfillmentAction:z.enum(['Ship','Hold']).optional(),
  fulfillmentPolicy:z.enum([
    'FillOrKill',
    'FillAll',
    'FillAllAvailable'
  ]).optional(),
  shipFromCountryCode:z.string().length(2).optional(),
  notificationEmails:z.array(
    z.string().email().max(64)
  ).optional(),
  featureConstraints:z.array(featureSettings).optional(),
  items:z.array(updateItem).optional()
}).strict().refine(
  value=>Object.values(value).some(v=>v!==undefined),
  {message:'At least one fulfillment-order field must be provided'}
);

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
