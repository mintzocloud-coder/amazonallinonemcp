import type { AmazonClient } from '../core/amazon-client.js';
import type { OperationDescriptor, RiskLevel } from '../core/types.js';
import { assertExecutionAllowed } from '../core/policy.js';

const BASE='/service/v1';

function op(
  id:string,
  method:OperationDescriptor['method'],
  path:string,
  risk:RiskLevel='read'
):OperationDescriptor {
  return {
    id:`services.${id}.v1`,
    method,
    path:`${BASE}${path}`,
    risk,
    defaultRatePerSecond:5,
    defaultBurst:20
  };
}

function bind(path:string,ids:Record<string,string>):string {
  let out=path;
  for(const [key,value] of Object.entries(ids)){
    out=out.replace(`{${key}}`,encodeURIComponent(value));
  }
  return out;
}

const OPS={
  getJob:op('getServiceJobByServiceJobId','GET','/serviceJobs/{serviceJobId}'),
  cancelJob:op('cancelServiceJobByServiceJobId','PUT','/serviceJobs/{serviceJobId}/cancellations','high-risk-write'),
  completeJob:op('completeServiceJobByServiceJobId','PUT','/serviceJobs/{serviceJobId}/completions','high-risk-write'),
  listJobs:op('getServiceJobs','GET','/serviceJobs'),
  addAppointment:op('addAppointmentForServiceJobByServiceJobId','POST','/serviceJobs/{serviceJobId}/appointments','high-risk-write'),
  rescheduleAppointment:op('rescheduleAppointmentForServiceJobByServiceJobId','POST','/serviceJobs/{serviceJobId}/appointments/{appointmentId}','high-risk-write'),
  assignResources:op('assignAppointmentResources','PUT','/serviceJobs/{serviceJobId}/appointments/{appointmentId}/resources','high-risk-write'),
  setFulfillment:op('setAppointmentFulfillmentData','PUT','/serviceJobs/{serviceJobId}/appointments/{appointmentId}/fulfillment','high-risk-write'),
  rangeCapacity:op('getRangeSlotCapacity','POST','/serviceResources/{resourceId}/capacity/range'),
  fixedCapacity:op('getFixedSlotCapacity','POST','/serviceResources/{resourceId}/capacity/fixed'),
  updateSchedule:op('updateSchedule','PUT','/serviceResources/{resourceId}/schedules','high-risk-write'),
  createReservation:op('createReservation','POST','/reservation','high-risk-write'),
  updateReservation:op('updateReservation','PUT','/reservation/{reservationId}','high-risk-write'),
  cancelReservation:op('cancelReservation','DELETE','/reservation/{reservationId}','high-risk-write'),
  jobSlots:op('getAppointmmentSlotsByJobId','GET','/serviceJobs/{serviceJobId}/appointmentSlots'),
  appointmentSlots:op('getAppointmentSlots','GET','/appointmentSlots'),
  uploadDestination:op('createServiceDocumentUploadDestination','POST','/documents')
} as const;

export class ServicesService {
  constructor(private readonly client:AmazonClient) {}

  private call(
    operation:OperationDescriptor,
    marketplaceId:string,
    input:{
      ids?:Record<string,string>;
      query?:Record<string,string|number|boolean|undefined>;
      body?:unknown;
      approved?:boolean;
    }={}
  ) {
    assertExecutionAllowed({
      risk:operation.risk,
      approved:input.approved,
      dryRun:operation.risk==='read'
    });
    return this.client.request(
      {...operation,path:bind(operation.path,input.ids??{})},
      marketplaceId,
      {query:input.query,body:input.body}
    );
  }

  getJob(marketplaceId:string,serviceJobId:string) {
    return this.call(OPS.getJob,marketplaceId,{ids:{serviceJobId}});
  }

  listJobs(
    marketplaceId:string,
    query:Record<string,string|number|boolean|undefined>={}
  ) {
    return this.call(OPS.listJobs,marketplaceId,{query});
  }

  cancelJob(
    marketplaceId:string,
    serviceJobId:string,
    body:unknown,
    approved=false
  ) {
    return this.call(OPS.cancelJob,marketplaceId,{
      ids:{serviceJobId},body,approved
    });
  }

  completeJob(
    marketplaceId:string,
    serviceJobId:string,
    body:unknown,
    approved=false
  ) {
    return this.call(OPS.completeJob,marketplaceId,{
      ids:{serviceJobId},body,approved
    });
  }

  addAppointment(
    marketplaceId:string,
    serviceJobId:string,
    body:unknown,
    approved=false
  ) {
    return this.call(OPS.addAppointment,marketplaceId,{
      ids:{serviceJobId},body,approved
    });
  }

  rescheduleAppointment(
    marketplaceId:string,
    serviceJobId:string,
    appointmentId:string,
    body:unknown,
    approved=false
  ) {
    return this.call(OPS.rescheduleAppointment,marketplaceId,{
      ids:{serviceJobId,appointmentId},body,approved
    });
  }

  assignResources(
    marketplaceId:string,
    serviceJobId:string,
    appointmentId:string,
    body:unknown,
    approved=false
  ) {
    return this.call(OPS.assignResources,marketplaceId,{
      ids:{serviceJobId,appointmentId},body,approved
    });
  }

  setFulfillment(
    marketplaceId:string,
    serviceJobId:string,
    appointmentId:string,
    body:unknown,
    approved=false
  ) {
    return this.call(OPS.setFulfillment,marketplaceId,{
      ids:{serviceJobId,appointmentId},body,approved
    });
  }

  rangeCapacity(
    marketplaceId:string,
    resourceId:string,
    body:unknown
  ) {
    return this.call(OPS.rangeCapacity,marketplaceId,{
      ids:{resourceId},body
    });
  }

  fixedCapacity(
    marketplaceId:string,
    resourceId:string,
    body:unknown
  ) {
    return this.call(OPS.fixedCapacity,marketplaceId,{
      ids:{resourceId},body
    });
  }

  updateSchedule(
    marketplaceId:string,
    resourceId:string,
    body:unknown,
    approved=false
  ) {
    return this.call(OPS.updateSchedule,marketplaceId,{
      ids:{resourceId},body,approved
    });
  }

  createReservation(
    marketplaceId:string,
    body:unknown,
    approved=false
  ) {
    return this.call(OPS.createReservation,marketplaceId,{body,approved});
  }

  updateReservation(
    marketplaceId:string,
    reservationId:string,
    body:unknown,
    approved=false
  ) {
    return this.call(OPS.updateReservation,marketplaceId,{
      ids:{reservationId},body,approved
    });
  }

  cancelReservation(
    marketplaceId:string,
    reservationId:string,
    approved=false
  ) {
    return this.call(OPS.cancelReservation,marketplaceId,{
      ids:{reservationId},approved
    });
  }

  getJobAppointmentSlots(
    marketplaceId:string,
    serviceJobId:string,
    query:Record<string,string|number|boolean|undefined>={}
  ) {
    return this.call(OPS.jobSlots,marketplaceId,{
      ids:{serviceJobId},query
    });
  }

  getAppointmentSlots(
    marketplaceId:string,
    query:Record<string,string|number|boolean|undefined>={}
  ) {
    return this.call(OPS.appointmentSlots,marketplaceId,{query});
  }

  createDocumentUploadDestination(
    marketplaceId:string,
    body:unknown
  ) {
    return this.call(OPS.uploadDestination,marketplaceId,{body});
  }
}
