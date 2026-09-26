import { describe, it, vi } from 'vitest';
import { ServicesService } from '../../src/domains/services.js';
import { MID, PROFILE, assertContract, approved, mockRequest } from './harness.js';

export const COVERED_OP_IDS: string[] = [
  'services.getServiceJobByServiceJobId.v1',
  'services.getServiceJobs.v1',
  'services.cancelServiceJobByServiceJobId.v1',
  'services.completeServiceJobByServiceJobId.v1',
  'services.addAppointmentForServiceJobByServiceJobId.v1',
  'services.rescheduleAppointmentForServiceJobByServiceJobId.v1',
  'services.assignAppointmentResources.v1',
  'services.setAppointmentFulfillmentData.v1',
  'services.getRangeSlotCapacity.v1',
  'services.getFixedSlotCapacity.v1',
  'services.updateSchedule.v1',
  'services.createReservation.v1',
  'services.updateReservation.v1',
  'services.cancelReservation.v1',
  'services.getAppointmmentSlotsByJobId.v1',
  'services.getAppointmentSlots.v1',
  'services.createServiceDocumentUploadDestination.v1',
];

export function defineContractTests() {
  describe('services http contract', () => {
    it('getJob -> GET /service/v1/serviceJobs/{serviceJobId}', async () => {
      const request = mockRequest();
      const svc = new ServicesService({ request } as any);
      await approved('getJob', () => svc.getJob('ATVPDKIKX0DER', 'SERVICEJOB1'));
      assertContract(request, 'services.getServiceJobByServiceJobId.v1', '/service/v1/serviceJobs/SERVICEJOB1');
    });
    it('listJobs -> GET /service/v1/serviceJobs', async () => {
      const request = mockRequest();
      const svc = new ServicesService({ request } as any);
      await approved('listJobs', () => svc.listJobs('ATVPDKIKX0DER'));
      assertContract(request, 'services.getServiceJobs.v1', '/service/v1/serviceJobs');
    });
    it('cancelJob -> PUT /service/v1/serviceJobs/{serviceJobId}/cancellations', async () => {
      const request = mockRequest();
      const svc = new ServicesService({ request } as any);
      await approved('cancelJob', () => svc.cancelJob('ATVPDKIKX0DER', 'SERVICEJOB1'));
      assertContract(request, 'services.cancelServiceJobByServiceJobId.v1', '/service/v1/serviceJobs/SERVICEJOB1/cancellations');
    });
    it('completeJob -> PUT /service/v1/serviceJobs/{serviceJobId}/completions', async () => {
      const request = mockRequest();
      const svc = new ServicesService({ request } as any);
      await approved('completeJob', () => svc.completeJob('ATVPDKIKX0DER', 'SERVICEJOB1'));
      assertContract(request, 'services.completeServiceJobByServiceJobId.v1', '/service/v1/serviceJobs/SERVICEJOB1/completions');
    });
    it('addAppointment -> POST /service/v1/serviceJobs/{serviceJobId}/appointments', async () => {
      const request = mockRequest({appointmentId:'APPT1'});
      const svc = new ServicesService({ request } as any);
      await approved('addAppointment', () => svc.addAppointment('ATVPDKIKX0DER', 'SERVICEJOB1', {} as any));
      assertContract(request, 'services.addAppointmentForServiceJobByServiceJobId.v1', '/service/v1/serviceJobs/SERVICEJOB1/appointments');
    });
    it('rescheduleAppointment -> POST /service/v1/serviceJobs/{serviceJobId}/appointments/{appointmentId}', async () => {
      const request = mockRequest();
      const svc = new ServicesService({ request } as any);
      await approved('rescheduleAppointment', () => svc.rescheduleAppointment('ATVPDKIKX0DER', 'SERVICEJOB1', 'APPOINTMENT1', {} as any));
      assertContract(request, 'services.rescheduleAppointmentForServiceJobByServiceJobId.v1', '/service/v1/serviceJobs/SERVICEJOB1/appointments/APPOINTMENT1');
    });
    it('assignResources -> PUT /service/v1/serviceJobs/{serviceJobId}/appointments/{appointmentId}/resources', async () => {
      const request = mockRequest();
      const svc = new ServicesService({ request } as any);
      await approved('assignResources', () => svc.assignResources('ATVPDKIKX0DER', 'SERVICEJOB1', 'APPOINTMENT1', {} as any));
      assertContract(request, 'services.assignAppointmentResources.v1', '/service/v1/serviceJobs/SERVICEJOB1/appointments/APPOINTMENT1/resources');
    });
    it('setFulfillment -> PUT /service/v1/serviceJobs/{serviceJobId}/appointments/{appointmentId}/fulfillment', async () => {
      const request = mockRequest();
      const svc = new ServicesService({ request } as any);
      await approved('setFulfillment', () => svc.setFulfillment('ATVPDKIKX0DER', 'SERVICEJOB1', 'APPOINTMENT1', {} as any));
      assertContract(request, 'services.setAppointmentFulfillmentData.v1', '/service/v1/serviceJobs/SERVICEJOB1/appointments/APPOINTMENT1/fulfillment');
    });
    it('rangeCapacity -> POST /service/v1/serviceResources/{resourceId}/capacity/range', async () => {
      const request = mockRequest();
      const svc = new ServicesService({ request } as any);
      await approved('rangeCapacity', () => svc.rangeCapacity('ATVPDKIKX0DER', 'RESOURCE1', {} as any));
      assertContract(request, 'services.getRangeSlotCapacity.v1', '/service/v1/serviceResources/RESOURCE1/capacity/range');
    });
    it('fixedCapacity -> POST /service/v1/serviceResources/{resourceId}/capacity/fixed', async () => {
      const request = mockRequest();
      const svc = new ServicesService({ request } as any);
      await approved('fixedCapacity', () => svc.fixedCapacity('ATVPDKIKX0DER', 'RESOURCE1', {} as any));
      assertContract(request, 'services.getFixedSlotCapacity.v1', '/service/v1/serviceResources/RESOURCE1/capacity/fixed');
    });
    it('updateSchedule -> PUT /service/v1/serviceResources/{resourceId}/schedules', async () => {
      const request = mockRequest();
      const svc = new ServicesService({ request } as any);
      await approved('updateSchedule', () => svc.updateSchedule('ATVPDKIKX0DER', 'RESOURCE1', {} as any));
      assertContract(request, 'services.updateSchedule.v1', '/service/v1/serviceResources/RESOURCE1/schedules');
    });
    it('createReservation -> POST /service/v1/reservation', async () => {
      const request = mockRequest();
      const svc = new ServicesService({ request } as any);
      await approved('createReservation', () => svc.createReservation('ATVPDKIKX0DER', {} as any));
      assertContract(request, 'services.createReservation.v1', '/service/v1/reservation');
    });
    it('updateReservation -> PUT /service/v1/reservation/{reservationId}', async () => {
      const request = mockRequest();
      const svc = new ServicesService({ request } as any);
      await approved('updateReservation', () => svc.updateReservation('ATVPDKIKX0DER', 'RESERVATION1', {} as any));
      assertContract(request, 'services.updateReservation.v1', '/service/v1/reservation/RESERVATION1');
    });
    it('cancelReservation -> DELETE /service/v1/reservation/{reservationId}', async () => {
      const request = mockRequest();
      const svc = new ServicesService({ request } as any);
      await approved('cancelReservation', () => svc.cancelReservation('ATVPDKIKX0DER', 'RESERVATION1'));
      assertContract(request, 'services.cancelReservation.v1', '/service/v1/reservation/RESERVATION1');
    });
    it('getJobAppointmentSlots -> GET /service/v1/serviceJobs/{serviceJobId}/appointmentSlots', async () => {
      const request = mockRequest();
      const svc = new ServicesService({ request } as any);
      await approved('getJobAppointmentSlots', () => svc.getJobAppointmentSlots('ATVPDKIKX0DER', 'SERVICEJOB1'));
      assertContract(request, 'services.getAppointmmentSlotsByJobId.v1', '/service/v1/serviceJobs/SERVICEJOB1/appointmentSlots');
    });
    it('getAppointmentSlots -> GET /service/v1/appointmentSlots', async () => {
      const request = mockRequest();
      const svc = new ServicesService({ request } as any);
      await approved('getAppointmentSlots', () => svc.getAppointmentSlots('ATVPDKIKX0DER'));
      assertContract(request, 'services.getAppointmentSlots.v1', '/service/v1/appointmentSlots');
    });
    it('createDocumentUploadDestination -> POST /service/v1/documents', async () => {
      const request = mockRequest();
      const svc = new ServicesService({ request } as any);
      await approved('createDocumentUploadDestination', () => svc.createDocumentUploadDestination('ATVPDKIKX0DER', {} as any));
      assertContract(request, 'services.createServiceDocumentUploadDestination.v1', '/service/v1/documents');
    });
  });
}
