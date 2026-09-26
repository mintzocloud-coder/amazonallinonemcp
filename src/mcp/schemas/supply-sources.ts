import { z } from 'zod';

const timeUnit=z.enum(['Hours','Minutes','Days']);
const nonNegativeInteger=z.number().int().min(0);

const address=z.object({
  name:z.string().min(1),
  addressLine1:z.string().min(1),
  addressLine2:z.string().optional(),
  addressLine3:z.string().optional(),
  city:z.string().optional(),
  county:z.string().optional(),
  district:z.string().optional(),
  stateOrRegion:z.string().min(1),
  postalCode:z.string().optional(),
  countryCode:z.string().length(2),
  phone:z.string().optional()
}).strict();

const contactDetails=z.object({
  primary:z.object({
    email:z.string().email().optional(),
    phone:z.string().optional()
  }).strict().optional()
}).strict();

const duration=z.object({
  value:nonNegativeInteger.optional(),
  timeUnit:timeUnit.optional()
}).strict();

const throughputConfig=z.object({
  throughputCap:z.object({
    value:nonNegativeInteger.optional(),
    timeUnit:timeUnit.optional()
  }).strict().optional(),
  throughputUnit:z.literal('Order')
}).strict();

const operatingHour=z.object({
  startTime:z.string().regex(/^\d{2}:\d{2}$/).optional(),
  endTime:z.string().regex(/^\d{2}:\d{2}$/).optional()
}).strict();

const operatingHours=z.array(operatingHour);

const operatingHoursByDay=z.object({
  monday:operatingHours.optional(),
  tuesday:operatingHours.optional(),
  wednesday:operatingHours.optional(),
  thursday:operatingHours.optional(),
  friday:operatingHours.optional(),
  saturday:operatingHours.optional(),
  sunday:operatingHours.optional()
}).strict();

const operationalConfiguration=z.object({
  contactDetails:contactDetails.optional(),
  throughputConfig:throughputConfig.optional(),
  operatingHoursByDay:operatingHoursByDay.optional(),
  handlingTime:duration.optional()
}).strict();

const parkingConfiguration=z.object({
  parkingCostType:z.enum(['Free','Other']).optional(),
  parkingSpotIdentificationType:z.enum(['Numbered','Other']).optional(),
  numberOfParkingSpots:nonNegativeInteger.optional()
}).strict();

const addressWithContact=z.object({
  contactDetails:contactDetails.optional(),
  address:address.optional()
}).strict();

const returnLocation=z.object({
  supplySourceId:z.string().min(1).optional(),
  addressWithContact:addressWithContact.optional()
}).strict();

const parkingWithAddressConfiguration=parkingConfiguration.extend({
  address:address.optional()
}).strict();

const inStorePickupConfiguration=z.object({
  isSupported:z.boolean().optional(),
  parkingConfiguration:parkingConfiguration.optional()
}).strict();

const curbsidePickupConfiguration=z.object({
  isSupported:z.boolean().optional(),
  operationalConfiguration:operationalConfiguration.optional(),
  parkingWithAddressConfiguration:parkingWithAddressConfiguration.optional()
}).strict();

const deliveryChannel=z.object({
  isSupported:z.boolean().optional(),
  operationalConfiguration:operationalConfiguration.optional()
}).strict();

const pickupChannel=z.object({
  inventoryHoldPeriod:duration.optional(),
  isSupported:z.boolean().optional(),
  operationalConfiguration:operationalConfiguration.optional(),
  inStorePickupConfiguration:inStorePickupConfiguration.optional(),
  curbsidePickupConfiguration:curbsidePickupConfiguration.optional()
}).strict();

const outboundCapability=z.object({
  isSupported:z.boolean().optional(),
  operationalConfiguration:operationalConfiguration.optional(),
  returnLocation:returnLocation.optional(),
  deliveryChannel:deliveryChannel.optional(),
  pickupChannel:pickupChannel.optional()
}).strict();

const servicesCapability=z.object({
  isSupported:z.boolean().optional(),
  operationalConfiguration:operationalConfiguration.optional()
}).strict();

const configuration=z.object({
  operationalConfiguration:operationalConfiguration.optional(),
  timezone:z.string().min(1).optional()
}).strict();

const capabilities=z.object({
  outbound:outboundCapability.optional(),
  services:servicesCapability.optional()
}).strict();

export const createSupplySourceBodySchema=z.object({
  supplySourceCode:z.string().min(1),
  alias:z.string().min(1),
  address
}).strict();

export const updateSupplySourceBodySchema=z.object({
  alias:z.string().min(1).optional(),
  configuration:configuration.optional(),
  capabilities:capabilities.optional()
}).strict().refine(
  value =>
    value.alias !== undefined ||
    value.configuration !== undefined ||
    value.capabilities !== undefined,
  {message:'At least one Supply Source field must be provided'}
);

export const updateSupplySourceStatusSchema=z.enum([
  'Active',
  'Inactive'
]);
