import { z } from 'zod';

const isoDateTime=z.string().datetime();

const appointmentTime=z.object({
  startTime:isoDateTime,
  durationInMinutes:z.number().int().positive().optional()
}).strict();

const appointmentResource=z.object({
  resourceId:z.string().min(1).optional()
}).strict();

const appointmentResources=z.array(appointmentResource);

const dateTimeRange=z.object({
  startTime:isoDateTime,
  endTime:isoDateTime
}).strict();

const fulfillmentTime=z.object({
  startTime:isoDateTime.optional(),
  endTime:isoDateTime.optional()
}).strict();

const fulfillmentDocument=z.object({
  uploadDestinationId:z.string().min(1).optional(),
  contentSha256:z.string().min(1).optional()
}).strict();

const fulfillmentDocuments=z.array(fulfillmentDocument);

const capacityType=z.enum([
  'SCHEDULED_CAPACITY',
  'AVAILABLE_CAPACITY',
  'ENCUMBERED_CAPACITY',
  'RESERVED_CAPACITY'
]);

const dayOfWeek=z.enum([
  'MONDAY','TUESDAY','WEDNESDAY',
  'THURSDAY','FRIDAY','SATURDAY','SUNDAY'
]);

const recurrence=z.object({
  endTime:isoDateTime,
  daysOfWeek:z.array(dayOfWeek).optional(),
  daysOfMonth:z.array(
    z.number().int().min(1).max(31)
  ).optional()
}).strict();

const availabilityRecord=z.object({
  startTime:isoDateTime,
  endTime:isoDateTime,
  recurrence:recurrence.optional(),
  capacity:z.number().int().min(1).optional()
}).strict();

const reservation=z.object({
  reservationId:z.string().min(1).optional(),
  type:z.enum([
    'APPOINTMENT','TRAVEL','VACATION','BREAK','TRAINING'
  ]),
  availability:availabilityRecord
}).strict();

export const servicesAddAppointmentBodySchema=z.object({
  appointmentTime
}).strict();

export const servicesRescheduleAppointmentBodySchema=z.object({
  appointmentTime,
  rescheduleReasonCode:z.string().min(1)
}).strict();

export const servicesAssignResourcesBodySchema=z.object({
  resources:appointmentResources
}).strict();

export const servicesSetFulfillmentBodySchema=z.object({
  estimatedArrivalTime:dateTimeRange.optional(),
  fulfillmentTime:fulfillmentTime.optional(),
  appointmentResources:appointmentResources.optional(),
  fulfillmentDocuments:fulfillmentDocuments.optional()
}).strict().refine(
  value=>Object.keys(value).length>0,
  {message:'At least one fulfillment field must be provided'}
);

export const servicesRangeCapacityBodySchema=z.object({
  capacityTypes:z.array(capacityType).optional(),
  startDateTime:isoDateTime,
  endDateTime:isoDateTime
}).strict();

export const servicesFixedCapacityBodySchema=z.object({
  capacityTypes:z.array(capacityType).optional(),
  slotDuration:z.number().int().min(5).max(360)
    .refine(value=>value%5===0,{
      message:'slotDuration must be a multiple of 5'
    })
    .optional(),
  startDateTime:isoDateTime,
  endDateTime:isoDateTime
}).strict();

export const servicesUpdateScheduleBodySchema=z.object({
  schedules:z.array(availabilityRecord)
}).strict();

export const servicesReservationBodySchema=z.object({
  resourceId:z.string().min(1),
  reservation
}).strict();

export const servicesUploadDocumentBodySchema=z.object({
  contentType:z.enum([
    'TIFF','JPG','PNG','JPEG','GIF','PDF'
  ]),
  contentLength:z.number().int().min(1).max(5_242_880),
  contentMD5:z.string()
    .regex(/^[A-Za-z0-9+/]{22}={2}$/)
    .optional()
}).strict();
