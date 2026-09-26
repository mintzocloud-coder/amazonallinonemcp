import type { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { z } from 'zod';
import type { AmazonRuntime } from '../runtime.js';
import { guardToolHandler } from './result.js';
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
    description:'Fetch full details of one Amazon Services job by its ID. Use the list tool to FIND by filters; use get_job only when you already have the serviceJobId. Requires marketplaceId (e.g. ATVPDKIKX0DER for amazon.com, A21TJRUUN4KGV for amazon.in) and serviceJobId. Read-only.',
    inputSchema:z.object({
      marketplaceId:z.string().min(1),
      serviceJobId:z.string().min(1)
    }),
    annotations: { readOnlyHint: true, idempotentHint: true, openWorldHint: true, title: 'Services get job' }
  },input=>guardToolHandler(async () => await runtime().services.getJob(
    input.marketplaceId,input.serviceJobId
  )));

  server.registerTool('services_list_jobs',{
    description:'Search the seller\'s Amazon Services jobs by filters such as date, status, or job type. Use this to FIND jobs; use get_job only when you already have the serviceJobId. Requires marketplaceId (e.g. ATVPDKIKX0DER for amazon.com, A21TJRUUN4KGV for amazon.in); pass filters in query; paginate with nextToken. Read-only.',
    inputSchema:z.object({
      marketplaceId:z.string().min(1),
      query:querySchema
    }),
    annotations: { readOnlyHint: true, idempotentHint: true, openWorldHint: true, title: 'Services list jobs' }
  },input=>guardToolHandler(async () => await runtime().services.listJobs(
    input.marketplaceId,input.query
  )));

  server.registerTool('services_cancel_job',{
    description:'Cancel a service job so it will not be performed. This ends the job without marking it done; use complete_job when the work was actually finished. Requires marketplaceId (e.g. ATVPDKIKX0DER for amazon.com, A21TJRUUN4KGV for amazon.in), serviceJobId, and approved: true. Mutating: changes live Amazon data. Requires owner approval — confirm with the user before calling.',
    inputSchema:z.object({
      marketplaceId:z.string().min(1),
      serviceJobId:z.string().min(1),
      approved:z.literal(true)
    }),
    annotations: { destructiveHint: true, idempotentHint: true, openWorldHint: true, title: 'Services cancel job' }
  },input=>guardToolHandler(async () => await runtime().services.cancelJob(
    input.marketplaceId,input.serviceJobId,input.approved
  )));

  server.registerTool('services_complete_job',{
    description:'Mark a service job complete after the work has been done. Use cancel_job instead when the job should be dropped without being performed. Requires marketplaceId (e.g. ATVPDKIKX0DER for amazon.com, A21TJRUUN4KGV for amazon.in), serviceJobId, and approved: true. Mutating: changes live Amazon data. Requires owner approval — confirm with the user before calling.',
    inputSchema:z.object({
      marketplaceId:z.string().min(1),
      serviceJobId:z.string().min(1),
      approved:z.literal(true)
    }),
    annotations: { destructiveHint: true, idempotentHint: false, openWorldHint: true, title: 'Services complete job' }
  },input=>guardToolHandler(async () => await runtime().services.completeJob(
    input.marketplaceId,input.serviceJobId,input.approved
  )));

  server.registerTool('services_add_appointment',{
    description:'Add a new appointment to an existing service job. This books time; it does not change an existing appointment, use reschedule_appointment for that. Requires marketplaceId (e.g. ATVPDKIKX0DER for amazon.com, A21TJRUUN4KGV for amazon.in), serviceJobId, body.appointmentTime (dates in ISO 8601, e.g. 2026-09-01T00:00:00Z), and approved: true. Mutating: changes live Amazon data. Requires owner approval — confirm with the user before calling.',
    inputSchema:z.object({
      marketplaceId:z.string().min(1),
      serviceJobId:z.string().min(1),
      body:servicesAddAppointmentBodySchema,
      approved:z.literal(true)
    }),
    annotations: { destructiveHint: true, idempotentHint: false, openWorldHint: true, title: 'Services add appointment' }
  },input=>guardToolHandler(async () => await runtime().services.addAppointment(
    input.marketplaceId,input.serviceJobId,input.body,input.approved
  )));

  server.registerTool('services_reschedule_appointment',{
    description:'Move an existing appointment to a new time; do not use add_appointment for this. Unlike add_appointment it also needs appointmentId and a rescheduleReasonCode. Requires marketplaceId (e.g. ATVPDKIKX0DER for amazon.com, A21TJRUUN4KGV for amazon.in), serviceJobId, appointmentId, body.appointmentTime (dates in ISO 8601, e.g. 2026-09-01T00:00:00Z), and approved: true. Mutating: changes live Amazon data. Requires owner approval — confirm with the user before calling.',
    inputSchema:z.object({
      marketplaceId:z.string().min(1),
      serviceJobId:z.string().min(1),
      appointmentId:z.string().min(1),
      body:servicesRescheduleAppointmentBodySchema,
      approved:z.literal(true)
    }),
    annotations: { destructiveHint: true, idempotentHint: false, openWorldHint: true, title: 'Services reschedule appointment' }
  },input=>guardToolHandler(async () => await runtime().services.rescheduleAppointment(
    input.marketplaceId,input.serviceJobId,input.appointmentId,input.body,input.approved
  )));

  server.registerTool('services_assign_appointment_resources',{
    description:'Assign the people or assets that will perform an appointment. This sets who does the work, not the appointment time. Requires marketplaceId (e.g. ATVPDKIKX0DER for amazon.com, A21TJRUUN4KGV for amazon.in), serviceJobId, appointmentId, body.resources, and approved: true. Mutating: changes live Amazon data. Requires owner approval — confirm with the user before calling.',
    inputSchema:z.object({
      marketplaceId:z.string().min(1),
      serviceJobId:z.string().min(1),
      appointmentId:z.string().min(1),
      body:servicesAssignResourcesBodySchema,
      approved:z.literal(true)
    }),
    annotations: { destructiveHint: true, idempotentHint: false, openWorldHint: true, title: 'Services assign appointment resources' }
  },input=>guardToolHandler(async () => await runtime().services.assignResources(
    input.marketplaceId,input.serviceJobId,input.appointmentId,input.body,input.approved
  )));

  server.registerTool('services_set_appointment_fulfillment',{
    description:'Record fulfillment details for an appointment: arrival estimate, actual time, resources, or documents. This logs completion; it does not book or move appointments. Requires marketplaceId (e.g. ATVPDKIKX0DER for amazon.com, A21TJRUUN4KGV for amazon.in), serviceJobId, appointmentId, a body with at least one fulfillment field, and approved: true. Mutating: changes live Amazon data. Requires owner approval — confirm with the user before calling.',
    inputSchema:z.object({
      marketplaceId:z.string().min(1),
      serviceJobId:z.string().min(1),
      appointmentId:z.string().min(1),
      body:servicesSetFulfillmentBodySchema,
      approved:z.literal(true)
    }),
    annotations: { destructiveHint: true, idempotentHint: true, openWorldHint: true, title: 'Services set appointment fulfillment' }
  },input=>guardToolHandler(async () => await runtime().services.setFulfillment(
    input.marketplaceId,input.serviceJobId,input.appointmentId,input.body,input.approved
  )));

  server.registerTool('services_get_range_capacity',{
    description:'Get a resource\'s available capacity over open time ranges (range slots). Use this for flexible windows; use get_fixed_capacity for fixed-length slots. Requires marketplaceId (e.g. ATVPDKIKX0DER for amazon.com, A21TJRUUN4KGV for amazon.in), resourceId, and body start/endDateTime (dates in ISO 8601, e.g. 2026-09-01T00:00:00Z). Read-only.',
    inputSchema:z.object({
      marketplaceId:z.string().min(1),
      resourceId:z.string().min(1),
      body:servicesRangeCapacityBodySchema
    }),
    annotations: { readOnlyHint: true, idempotentHint: true, openWorldHint: true, title: 'Services get range capacity' }
  },input=>guardToolHandler(async () => await runtime().services.rangeCapacity(
    input.marketplaceId,input.resourceId,input.body
  )));

  server.registerTool('services_get_fixed_capacity',{
    description:'Get a resource\'s available capacity in fixed-length slots. Use this when slots have a set duration (body.slotDuration, multiple of 5 minutes); use get_range_capacity for open time windows. Requires marketplaceId (e.g. ATVPDKIKX0DER for amazon.com, A21TJRUUN4KGV for amazon.in), resourceId, and body start/endDateTime (dates in ISO 8601, e.g. 2026-09-01T00:00:00Z). Read-only.',
    inputSchema:z.object({
      marketplaceId:z.string().min(1),
      resourceId:z.string().min(1),
      body:servicesFixedCapacityBodySchema
    }),
    annotations: { readOnlyHint: true, idempotentHint: true, openWorldHint: true, title: 'Services get fixed capacity' }
  },input=>guardToolHandler(async () => await runtime().services.fixedCapacity(
    input.marketplaceId,input.resourceId,input.body
  )));

  server.registerTool('services_update_schedule',{
    description:'Update a resource\'s availability schedule (e.g. working hours). This changes schedules; use the capacity tools to only check availability. Requires marketplaceId (e.g. ATVPDKIKX0DER for amazon.com, A21TJRUUN4KGV for amazon.in), resourceId, body.schedules, and approved: true. Mutating: changes live Amazon data. Requires owner approval — confirm with the user before calling.',
    inputSchema:z.object({
      marketplaceId:z.string().min(1),
      resourceId:z.string().min(1),
      body:servicesUpdateScheduleBodySchema,
      approved:z.literal(true)
    }),
    annotations: { destructiveHint: true, idempotentHint: true, openWorldHint: true, title: 'Services update schedule' }
  },input=>guardToolHandler(async () => await runtime().services.updateSchedule(
    input.marketplaceId,input.resourceId,input.body,input.approved
  )));

  server.registerTool('services_create_reservation',{
    description:'Create a new service reservation holding a resource\'s time. This books capacity; it is separate from adding appointments to jobs. Requires marketplaceId (e.g. ATVPDKIKX0DER for amazon.com, A21TJRUUN4KGV for amazon.in), body.resourceId plus reservation details, and approved: true. Mutating: changes live Amazon data. Requires owner approval — confirm with the user before calling.',
    inputSchema:z.object({
      marketplaceId:z.string().min(1),
      body:servicesReservationBodySchema,
      approved:z.literal(true)
    }),
    annotations: { destructiveHint: true, idempotentHint: false, openWorldHint: true, title: 'Services create reservation' }
  },input=>guardToolHandler(async () => await runtime().services.createReservation(
    input.marketplaceId,input.body,input.approved
  )));

  server.registerTool('services_update_reservation',{
    description:'Update an existing service reservation\'s details. Use this to change a reservation; use cancel_reservation to drop it entirely. Requires marketplaceId (e.g. ATVPDKIKX0DER for amazon.com, A21TJRUUN4KGV for amazon.in), reservationId, new body.reservation details, and approved: true. Mutating: changes live Amazon data. Requires owner approval — confirm with the user before calling.',
    inputSchema:z.object({
      marketplaceId:z.string().min(1),
      reservationId:z.string().min(1),
      body:servicesReservationBodySchema,
      approved:z.literal(true)
    }),
    annotations: { destructiveHint: true, idempotentHint: true, openWorldHint: true, title: 'Services update reservation' }
  },input=>guardToolHandler(async () => await runtime().services.updateReservation(
    input.marketplaceId,input.reservationId,input.body,input.approved
  )));

  server.registerTool('services_cancel_reservation',{
    description:'Cancel an existing service reservation, releasing the held time. This removes the reservation; use update_reservation to change it instead. Requires marketplaceId (e.g. ATVPDKIKX0DER for amazon.com, A21TJRUUN4KGV for amazon.in), reservationId, and approved: true. Mutating: changes live Amazon data. Requires owner approval — confirm with the user before calling.',
    inputSchema:z.object({
      marketplaceId:z.string().min(1),
      reservationId:z.string().min(1),
      approved:z.literal(true)
    }),
    annotations: { destructiveHint: true, idempotentHint: true, openWorldHint: true, title: 'Services cancel reservation' }
  },input=>guardToolHandler(async () => await runtime().services.cancelReservation(
    input.marketplaceId,input.reservationId,input.approved
  )));

  server.registerTool('services_get_job_appointment_slots',{
    description:'Get available appointment slots for ONE specific service job. Use this when you already have the serviceJobId; use get_appointment_slots for a general slot search. Requires marketplaceId (e.g. ATVPDKIKX0DER for amazon.com, A21TJRUUN4KGV for amazon.in), serviceJobId, and optional filters in query. Read-only.',
    inputSchema:z.object({
      marketplaceId:z.string().min(1),
      serviceJobId:z.string().min(1),
      query:querySchema
    }),
    annotations: { readOnlyHint: true, idempotentHint: true, openWorldHint: true, title: 'Services get job appointment slots' }
  },input=>guardToolHandler(async () => await runtime().services.getJobAppointmentSlots(
    input.marketplaceId,input.serviceJobId,input.query
  )));

  server.registerTool('services_get_appointment_slots',{
    description:'Search available appointment slots across services with filters. Use this for a general slot search; use get_job_appointment_slots when you already have a serviceJobId. Requires marketplaceId (e.g. ATVPDKIKX0DER for amazon.com, A21TJRUUN4KGV for amazon.in); pass filters in query. Read-only.',
    inputSchema:z.object({
      marketplaceId:z.string().min(1),
      query:querySchema
    }),
    annotations: { readOnlyHint: true, idempotentHint: true, openWorldHint: true, title: 'Services get appointment slots' }
  },input=>guardToolHandler(async () => await runtime().services.getAppointmentSlots(
    input.marketplaceId,input.query
  )));

  server.registerTool('services_create_document_upload_destination',{
    description:'Create an upload destination for a service document and get back where to upload it. This only prepares the target; it does not upload the file itself. Mutating: creates remote state on Amazon (POST /service/v1/documents). Requires marketplaceId (e.g. ATVPDKIKX0DER for amazon.com, A21TJRUUN4KGV for amazon.in), body.contentType (TIFF/JPG/PNG/JPEG/GIF/PDF), body.contentLength in bytes, and approved: true. Requires owner approval — confirm with the user before calling.',
    inputSchema:z.object({
      marketplaceId:z.string().min(1),
      body:servicesUploadDocumentBodySchema,
      approved:z.literal(true)
    }),
    annotations: { destructiveHint: true, idempotentHint: false, openWorldHint: true, title: 'Services create document upload destination' }
  },input=>guardToolHandler(async () => await runtime().services.createDocumentUploadDestination(
    input.marketplaceId,input.body,input.approved
  )));
}
