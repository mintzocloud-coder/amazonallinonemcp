import type { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { z } from 'zod';
import type { AmazonRuntime } from '../runtime.js';
import { toolResult } from './result.js';
import {
  servicesAddAppointmentBodySchema,
  servicesRescheduleAppointmentBodySchema,
  servicesAssignResourcesBodySchema,
  servicesSetFulfillmentBodySchema,
  servicesRangeCapacityBodySchema,
  servicesFixedCapacityBodySchema,
  servicesUpdateScheduleBodySchema,
  servicesReservationBodySchema,
  servicesUploadDocumentBodySchema
} from './schemas/services.js';

const querySchema=z.record(
  z.union([z.string(),z.number(),z.boolean()])
).default({});

export function registerServicesTools(
  server:McpServer,
  runtime:()=>AmazonRuntime
):void {
  server.registerTool('services_get_job',{
    description:'Get one Amazon Services API service job.',
    inputSchema:z.object({
      marketplaceId:z.string().min(1),
      serviceJobId:z.string().min(1)
    })
  },async input=>toolResult(await runtime().services.getJob(
    input.marketplaceId,input.serviceJobId
  )));

  server.registerTool('services_list_jobs',{
    description:'List Amazon Services API service jobs.',
    inputSchema:z.object({
      marketplaceId:z.string().min(1),
      query:querySchema
    })
  },async input=>toolResult(await runtime().services.listJobs(
    input.marketplaceId,input.query
  )));

  server.registerTool('services_cancel_job',{
    description:'Cancel a service job. Requires one-time owner approval.',
    inputSchema:z.object({
      marketplaceId:z.string().min(1),
      serviceJobId:z.string().min(1),
      approved:z.literal(true)
    })
  },async input=>toolResult(await runtime().services.cancelJob(
    input.marketplaceId,input.serviceJobId,input.approved
  )));

  server.registerTool('services_complete_job',{
    description:'Mark a service job complete. Requires one-time owner approval.',
    inputSchema:z.object({
      marketplaceId:z.string().min(1),
      serviceJobId:z.string().min(1),
      approved:z.literal(true)
    })
  },async input=>toolResult(await runtime().services.completeJob(
    input.marketplaceId,input.serviceJobId,input.approved
  )));

  server.registerTool('services_add_appointment',{
    description:'Add an appointment to a service job. Requires one-time owner approval.',
    inputSchema:z.object({
      marketplaceId:z.string().min(1),
      serviceJobId:z.string().min(1),
      body:servicesAddAppointmentBodySchema,
      approved:z.literal(true)
    })
  },async input=>toolResult(await runtime().services.addAppointment(
    input.marketplaceId,input.serviceJobId,input.body,input.approved
  )));

  server.registerTool('services_reschedule_appointment',{
    description:'Reschedule a service appointment. Requires one-time owner approval.',
    inputSchema:z.object({
      marketplaceId:z.string().min(1),
      serviceJobId:z.string().min(1),
      appointmentId:z.string().min(1),
      body:servicesRescheduleAppointmentBodySchema,
      approved:z.literal(true)
    })
  },async input=>toolResult(await runtime().services.rescheduleAppointment(
    input.marketplaceId,input.serviceJobId,input.appointmentId,input.body,input.approved
  )));

  server.registerTool('services_assign_appointment_resources',{
    description:'Assign resources to a service appointment. Requires one-time owner approval.',
    inputSchema:z.object({
      marketplaceId:z.string().min(1),
      serviceJobId:z.string().min(1),
      appointmentId:z.string().min(1),
      body:servicesAssignResourcesBodySchema,
      approved:z.literal(true)
    })
  },async input=>toolResult(await runtime().services.assignResources(
    input.marketplaceId,input.serviceJobId,input.appointmentId,input.body,input.approved
  )));

  server.registerTool('services_set_appointment_fulfillment',{
    description:'Set appointment fulfillment data. Requires one-time owner approval.',
    inputSchema:z.object({
      marketplaceId:z.string().min(1),
      serviceJobId:z.string().min(1),
      appointmentId:z.string().min(1),
      body:servicesSetFulfillmentBodySchema,
      approved:z.literal(true)
    })
  },async input=>toolResult(await runtime().services.setFulfillment(
    input.marketplaceId,input.serviceJobId,input.appointmentId,input.body,input.approved
  )));

  server.registerTool('services_get_range_capacity',{
    description:'Get service-resource range-slot capacity.',
    inputSchema:z.object({
      marketplaceId:z.string().min(1),
      resourceId:z.string().min(1),
      body:servicesRangeCapacityBodySchema
    })
  },async input=>toolResult(await runtime().services.rangeCapacity(
    input.marketplaceId,input.resourceId,input.body
  )));

  server.registerTool('services_get_fixed_capacity',{
    description:'Get service-resource fixed-slot capacity.',
    inputSchema:z.object({
      marketplaceId:z.string().min(1),
      resourceId:z.string().min(1),
      body:servicesFixedCapacityBodySchema
    })
  },async input=>toolResult(await runtime().services.fixedCapacity(
    input.marketplaceId,input.resourceId,input.body
  )));

  server.registerTool('services_update_schedule',{
    description:'Update service-resource schedule. Requires one-time owner approval.',
    inputSchema:z.object({
      marketplaceId:z.string().min(1),
      resourceId:z.string().min(1),
      body:servicesUpdateScheduleBodySchema,
      approved:z.literal(true)
    })
  },async input=>toolResult(await runtime().services.updateSchedule(
    input.marketplaceId,input.resourceId,input.body,input.approved
  )));

  server.registerTool('services_create_reservation',{
    description:'Create a service reservation. Requires one-time owner approval.',
    inputSchema:z.object({
      marketplaceId:z.string().min(1),
      body:servicesReservationBodySchema,
      approved:z.literal(true)
    })
  },async input=>toolResult(await runtime().services.createReservation(
    input.marketplaceId,input.body,input.approved
  )));

  server.registerTool('services_update_reservation',{
    description:'Update a service reservation. Requires one-time owner approval.',
    inputSchema:z.object({
      marketplaceId:z.string().min(1),
      reservationId:z.string().min(1),
      body:servicesReservationBodySchema,
      approved:z.literal(true)
    })
  },async input=>toolResult(await runtime().services.updateReservation(
    input.marketplaceId,input.reservationId,input.body,input.approved
  )));

  server.registerTool('services_cancel_reservation',{
    description:'Cancel a service reservation. Requires one-time owner approval.',
    inputSchema:z.object({
      marketplaceId:z.string().min(1),
      reservationId:z.string().min(1),
      approved:z.literal(true)
    })
  },async input=>toolResult(await runtime().services.cancelReservation(
    input.marketplaceId,input.reservationId,input.approved
  )));

  server.registerTool('services_get_job_appointment_slots',{
    description:'Get appointment slots for one service job.',
    inputSchema:z.object({
      marketplaceId:z.string().min(1),
      serviceJobId:z.string().min(1),
      query:querySchema
    })
  },async input=>toolResult(await runtime().services.getJobAppointmentSlots(
    input.marketplaceId,input.serviceJobId,input.query
  )));

  server.registerTool('services_get_appointment_slots',{
    description:'Get Amazon Services appointment slots.',
    inputSchema:z.object({
      marketplaceId:z.string().min(1),
      query:querySchema
    })
  },async input=>toolResult(await runtime().services.getAppointmentSlots(
    input.marketplaceId,input.query
  )));

  server.registerTool('services_create_document_upload_destination',{
    description:'Create a Services API document upload destination.',
    inputSchema:z.object({
      marketplaceId:z.string().min(1),
      body:servicesUploadDocumentBodySchema
    })
  },async input=>toolResult(await runtime().services.createDocumentUploadDestination(
    input.marketplaceId,input.body
  )));
}
