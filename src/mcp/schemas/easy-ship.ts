import { z } from 'zod';

const dimensions=z.object({
  length:z.number().min(0.01).optional(),
  width:z.number().min(0.01).optional(),
  height:z.number().min(0.01).optional(),
  unit:z.literal('cm').optional(),
  identifier:z.string().min(1).max(255).optional()
}).strict();

const weight=z.object({
  value:z.number().min(11).optional(),
  unit:z.enum(['grams','g']).optional()
}).strict();

const item=z.object({
  orderItemId:z.string().max(255).optional(),
  orderItemSerialNumbers:z.array(
    z.string().max(255)
  ).max(100).optional()
}).strict();

const timeSlot=z.object({
  slotId:z.string().min(1).max(255),
  startTime:z.string().datetime().optional(),
  endTime:z.string().datetime().optional(),
  handoverMethod:z.enum(['PICKUP','DROPOFF']).optional()
}).strict();

const packageDetails=z.object({
  packageItems:z.array(item).max(500).optional(),
  packageTimeSlot:timeSlot,
  packageIdentifier:z.string().optional()
}).strict();

export const easyShipListSlotsBodySchema=z.object({
  marketplaceId:z.string().min(1).max(255),
  amazonOrderId:z.string().min(1),
  packageDimensions:dimensions,
  packageWeight:weight
}).strict();

export const easyShipCreatePackageBodySchema=z.object({
  amazonOrderId:z.string().min(1),
  marketplaceId:z.string().min(1).max(255),
  packageDetails
}).strict();

export const easyShipUpdatePackagesBodySchema=z.object({
  marketplaceId:z.string().min(1).max(255),
  updatePackageDetailsList:z.array(
    z.object({
      scheduledPackageId:z.object({
        amazonOrderId:z.string().min(1),
        packageId:z.string().optional()
      }).strict(),
      packageTimeSlot:timeSlot
    }).strict()
  ).min(1).max(500)
}).strict();

export const easyShipBulkBodySchema=z.object({
  marketplaceId:z.string().min(1).max(255),
  orderScheduleDetailsList:z.array(
    z.object({
      amazonOrderId:z.string().min(1),
      packageDetails:packageDetails.optional()
    }).strict()
  ).min(1),
  labelFormat:z.enum(['PDF','ZPL'])
}).strict();
