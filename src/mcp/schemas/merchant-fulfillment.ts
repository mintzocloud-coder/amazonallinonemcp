import { z } from 'zod';

const weight=z.object({
  Value:z.number(),
  Unit:z.enum(['oz','g'])
}).strict();

const length=z.object({
  value:z.number().optional(),
  unit:z.enum(['inches','centimeters']).optional()
}).strict();

const currency=z.object({
  CurrencyCode:z.string().length(3),
  Amount:z.number()
}).strict();

const address=z.object({
  Name:z.string().max(30),
  AddressLine1:z.string().max(180),
  AddressLine2:z.string().max(60).optional(),
  AddressLine3:z.string().max(60).optional(),
  DistrictOrCounty:z.string().optional(),
  Email:z.string().min(1),
  City:z.string().max(30),
  StateOrProvinceCode:z.string().max(30).optional(),
  PostalCode:z.string().max(30),
  CountryCode:z.string().length(2),
  Phone:z.string().max(30)
}).strict();

const additionalSellerInput:z.ZodTypeAny=z.lazy(()=>z.object({
  DataType:z.string().optional(),
  ValueAsString:z.string().optional(),
  ValueAsBoolean:z.boolean().optional(),
  ValueAsInteger:z.number().int().optional(),
  ValueAsTimestamp:z.string().datetime().optional(),
  ValueAsAddress:address.optional(),
  ValueAsWeight:weight.optional(),
  ValueAsDimension:length.optional(),
  ValueAsCurrency:currency.optional()
}).strict());

const additionalSellerInputs=z.array(
  z.object({
    AdditionalInputFieldName:z.string().min(1),
    AdditionalSellerInput:additionalSellerInput
  }).strict()
);

const dangerousGoods=z.object({
  UnitedNationsRegulatoryId:z.string()
    .regex(/^(UN|ID|NA)[0-9]{4}$/)
    .optional(),
  TransportationRegulatoryClass:z.string()
    .regex(/^[1-9](\.[1-9])?$/)
    .optional(),
  PackingGroup:z.enum(['I','II','III']).optional(),
  PackingInstruction:z.enum([
    'PI965_SECTION_IA','PI965_SECTION_IB','PI965_SECTION_II',
    'PI966_SECTION_I','PI966_SECTION_II',
    'PI967_SECTION_I','PI967_SECTION_II',
    'PI968_SECTION_IA','PI968_SECTION_IB',
    'PI969_SECTION_I','PI969_SECTION_II',
    'PI970_SECTION_I','PI970_SECTION_II'
  ]).optional()
}).strict();

const item=z.object({
  OrderItemId:z.string().min(1),
  Quantity:z.number().int(),
  ItemWeight:weight.optional(),
  ItemDescription:z.string().optional(),
  TransparencyCodeList:z.array(z.string()).optional(),
  ItemLevelSellerInputsList:additionalSellerInputs.optional(),
  LiquidVolume:z.object({
    Unit:z.enum(['ML','L','FL_OZ','GAL','PT','QT','C']),
    Value:z.number()
  }).strict().optional(),
  IsHazmat:z.boolean().optional(),
  DangerousGoodsDetails:dangerousGoods.optional()
}).strict();

const packageDimensions=z.object({
  Length:z.number().optional(),
  Width:z.number().optional(),
  Height:z.number().optional(),
  Unit:z.enum(['inches','centimeters']).optional(),
  PredefinedPackageDimensions:z.string().min(1).optional()
}).strict().refine(
  value =>
    Boolean(value.PredefinedPackageDimensions) ||
    (
      value.Length!==undefined &&
      value.Width!==undefined &&
      value.Height!==undefined &&
      value.Unit!==undefined
    ),
  {
    message:
      'Specify PredefinedPackageDimensions or Length/Width/Height/Unit'
  }
);

const shippingServiceOptions=z.object({
  DeliveryExperience:z.enum([
    'DeliveryConfirmationWithAdultSignature',
    'DeliveryConfirmationWithSignature',
    'DeliveryConfirmationWithoutSignature',
    'NoTracking'
  ]),
  DeclaredValue:currency.optional(),
  CarrierWillPickUp:z.boolean(),
  CarrierWillPickUpOption:z.enum([
    'CarrierWillPickUp',
    'ShipperWillDropOff',
    'NoPreference'
  ]).optional(),
  LabelFormat:z.enum([
    'PDF','PNG','ZPL203','ZPL300','ShippingServiceDefault'
  ]).optional()
}).strict();

const shipmentRequestDetails=z.object({
  AmazonOrderId:z.string().min(1),
  SellerOrderId:z.string().max(64).optional(),
  ItemList:z.array(item),
  ShipFromAddress:address,
  PackageDimensions:packageDimensions,
  Weight:weight,
  MustArriveByDate:z.string().datetime().optional(),
  ShipDate:z.string().datetime().optional(),
  ShippingServiceOptions:shippingServiceOptions,
  LabelCustomization:z.object({
    CustomTextForLabel:z.string().max(14).optional(),
    StandardIdForLabel:z.literal('AmazonOrderId').optional()
  }).strict().optional()
}).strict();

export const merchantEligibleServicesBodySchema=z.object({
  ShipmentRequestDetails:shipmentRequestDetails,
  ShippingOfferingFilter:z.object({
    IncludePackingSlipWithLabel:z.boolean().optional(),
    IncludeComplexShippingOptions:z.boolean().optional(),
    CarrierWillPickUp:z.enum([
      'CarrierWillPickUp',
      'ShipperWillDropOff',
      'NoPreference'
    ]).optional(),
    DeliveryExperience:z.enum([
      'DeliveryConfirmationWithAdultSignature',
      'DeliveryConfirmationWithSignature',
      'DeliveryConfirmationWithoutSignature',
      'NoTracking',
      'NoPreference'
    ]).optional()
  }).strict().optional()
}).strict();

export const merchantAdditionalInputsBodySchema=z.object({
  ShippingServiceId:z.string().min(1),
  ShipFromAddress:address,
  OrderId:z.string().min(1)
}).strict();

export const merchantCreateShipmentBodySchema=z.object({
  ShipmentRequestDetails:shipmentRequestDetails,
  ShippingServiceId:z.string().min(1),
  ShippingServiceOfferId:z.string().optional(),
  HazmatType:z.enum(['None','LQHazmat']).optional(),
  LabelFormatOption:z.object({
    IncludePackingSlipWithLabel:z.boolean().optional()
  }).strict().optional(),
  ShipmentLevelSellerInputsList:additionalSellerInputs.optional()
}).strict();
