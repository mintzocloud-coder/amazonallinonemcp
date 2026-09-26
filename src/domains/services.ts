import type { AmazonClient } from '../core/amazon-client.js';
import type { OperationDescriptor, RiskLevel } from '../core/types.js';
import { assertExecutionAllowed } from '../core/policy.js';
import {
  deepSubsetMismatches,
  recordAt,
  verificationEvidence
} from '../core/verification.js';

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
  getJob:op(
    'getServiceJobByServiceJobId',
    'GET',
    '/serviceJobs/{serviceJobId}'
  ),
  cancelJob:op(
    'cancelServiceJobByServiceJobId',
    'PUT',
    '/serviceJobs/{serviceJobId}/cancellations',
    'high-risk-write'
  ),
  completeJob:op(
    'completeServiceJobByServiceJobId',
    'PUT',
    '/serviceJobs/{serviceJobId}/completions',
    'high-risk-write'
  ),
  listJobs:op(
    'getServiceJobs',
    'GET',
    '/serviceJobs'
  ),
  addAppointment:op(
    'addAppointmentForServiceJobByServiceJobId',
    'POST',
    '/serviceJobs/{serviceJobId}/appointments',
    'high-risk-write'
  ),
  rescheduleAppointment:op(
    'rescheduleAppointmentForServiceJobByServiceJobId',
    'POST',
    '/serviceJobs/{serviceJobId}/appointments/{appointmentId}',
    'high-risk-write'
  ),
  assignResources:op(
    'assignAppointmentResources',
    'PUT',
    '/serviceJobs/{serviceJobId}/appointments/{appointmentId}/resources',
    'high-risk-write'
  ),
  setFulfillment:op(
    'setAppointmentFulfillmentData',
    'PUT',
    '/serviceJobs/{serviceJobId}/appointments/{appointmentId}/fulfillment',
    'high-risk-write'
  ),
  rangeCapacity:op(
    'getRangeSlotCapacity',
    'POST',
    '/serviceResources/{resourceId}/capacity/range'
  ),
  fixedCapacity:op(
    'getFixedSlotCapacity',
    'POST',
    '/serviceResources/{resourceId}/capacity/fixed'
  ),
  updateSchedule:op(
    'updateSchedule',
    'PUT',
    '/serviceResources/{resourceId}/schedules',
    'high-risk-write'
  ),
  createReservation:op(
    'createReservation',
    'POST',
    '/reservation',
    'high-risk-write'
  ),
  updateReservation:op(
    'updateReservation',
    'PUT',
    '/reservation/{reservationId}',
    'high-risk-write'
  ),
  cancelReservation:op(
    'cancelReservation',
    'DELETE',
    '/reservation/{reservationId}',
    'high-risk-write'
  ),
  jobSlots:op(
    'getAppointmmentSlotsByJobId',
    'GET',
    '/serviceJobs/{serviceJobId}/appointmentSlots'
  ),
  appointmentSlots:op(
    'getAppointmentSlots',
    'GET',
    '/appointmentSlots'
  ),
  uploadDestination:op(
    'createServiceDocumentUploadDestination',
    'POST',
    '/documents'
  )
} as const;

export class ServicesService {
  constructor(private readonly client:AmazonClient) {}

  private call<T=unknown>(
    operation:OperationDescriptor,
    marketplaceId:string,
    input:{
      ids?:Record<string,string>;
      query?:Record<string,string|number|boolean|undefined>;
      body?:unknown;
      approved?:boolean;
    }={}
  ):Promise<T> {
    assertExecutionAllowed({
      risk:operation.risk,
      approved:input.approved,
      dryRun:operation.risk==='read'
    });

    return this.client.request<T>(
      {
        ...operation,
        path:bind(
          operation.path,
          input.ids??{}
        )
      },
      marketplaceId,
      {
        query:input.query,
        body:input.body
      }
    );
  }

  private async verifyJob(
    marketplaceId:string,
    serviceJobId:string,
    expectedStatus?:string,
    appointmentId?:string
  ) {
    const readBack=
      await this.getJob(
        marketplaceId,
        serviceJobId
      ) as Record<string,unknown>;

    const job=recordAt(readBack,'payload');
    const mismatches=[
      ...deepSubsetMismatches(
        job.serviceJobId,
        serviceJobId,
        '$.payload.serviceJobId'
      )
    ];

    if(
      expectedStatus &&
      job.serviceJobStatus!==expectedStatus
    ){
      mismatches.push(
        '$.payload.serviceJobStatus: expected '+
        JSON.stringify(expectedStatus)+
        ', got '+
        JSON.stringify(job.serviceJobStatus)
      );
    }

    if(appointmentId){
      const appointments=
        Array.isArray(job.appointments)
          ? job.appointments
          : [];

      const found=appointments.some(item=>{
        if(!item||typeof item!=='object')return false;
        return (
          (item as Record<string,unknown>).appointmentId===
          appointmentId
        );
      });

      if(!found){
        mismatches.push(
          '$.payload.appointments: missing appointmentId '+
          appointmentId
        );
      }
    }

    return verificationEvidence(
      readBack,
      mismatches
    );
  }

  getJob(
    marketplaceId:string,
    serviceJobId:string
  ) {
    return this.call(
      OPS.getJob,
      marketplaceId,
      {ids:{serviceJobId}}
    );
  }

  listJobs(
    marketplaceId:string,
    query:Record<string,string|number|boolean|undefined>={}
  ) {
    return this.call(
      OPS.listJobs,
      marketplaceId,
      {query}
    );
  }

  async cancelJob(
    marketplaceId:string,
    serviceJobId:string,
    approved=false
  ) {
    const result=await this.call(
      OPS.cancelJob,
      marketplaceId,
      {
        ids:{serviceJobId},
        approved
      }
    );

    return {
      result,
      ...await this.verifyJob(
        marketplaceId,
        serviceJobId,
        'CANCELLED'
      )
    };
  }

  async completeJob(
    marketplaceId:string,
    serviceJobId:string,
    approved=false
  ) {
    const result=await this.call(
      OPS.completeJob,
      marketplaceId,
      {
        ids:{serviceJobId},
        approved
      }
    );

    return {
      result,
      ...await this.verifyJob(
        marketplaceId,
        serviceJobId,
        'COMPLETED'
      )
    };
  }

  async addAppointment(
    marketplaceId:string,
    serviceJobId:string,
    body:unknown,
    approved=false
  ) {
    const result=await this.call<{
      appointmentId?:string;
    }>(
      OPS.addAppointment,
      marketplaceId,
      {
        ids:{serviceJobId},
        body,
        approved
      }
    );

    if(!result.appointmentId){
      throw new Error(
        'Services addAppointment returned no appointmentId'
      );
    }

    return {
      result,
      ...await this.verifyJob(
        marketplaceId,
        serviceJobId,
        undefined,
        result.appointmentId
      )
    };
  }

  async rescheduleAppointment(
    marketplaceId:string,
    serviceJobId:string,
    appointmentId:string,
    body:unknown,
    approved=false
  ) {
    const result=await this.call<{
      appointmentId?:string;
    }>(
      OPS.rescheduleAppointment,
      marketplaceId,
      {
        ids:{
          serviceJobId,
          appointmentId
        },
        body,
        approved
      }
    );

    const resultingAppointmentId=
      result.appointmentId??appointmentId;

    return {
      result,
      ...await this.verifyJob(
        marketplaceId,
        serviceJobId,
        undefined,
        resultingAppointmentId
      )
    };
  }

  assignResources(
    marketplaceId:string,
    serviceJobId:string,
    appointmentId:string,
    body:unknown,
    approved=false
  ) {
    return this.call(
      OPS.assignResources,
      marketplaceId,
      {
        ids:{
          serviceJobId,
          appointmentId
        },
        body,
        approved
      }
    );
  }

  setFulfillment(
    marketplaceId:string,
    serviceJobId:string,
    appointmentId:string,
    body:unknown,
    approved=false
  ) {
    return this.call(
      OPS.setFulfillment,
      marketplaceId,
      {
        ids:{
          serviceJobId,
          appointmentId
        },
        body,
        approved
      }
    );
  }

  rangeCapacity(
    marketplaceId:string,
    resourceId:string,
    body:unknown
  ) {
    return this.call(
      OPS.rangeCapacity,
      marketplaceId,
      {
        ids:{resourceId},
        body
      }
    );
  }

  fixedCapacity(
    marketplaceId:string,
    resourceId:string,
    body:unknown
  ) {
    return this.call(
      OPS.fixedCapacity,
      marketplaceId,
      {
        ids:{resourceId},
        body
      }
    );
  }

  updateSchedule(
    marketplaceId:string,
    resourceId:string,
    body:unknown,
    approved=false
  ) {
    return this.call(
      OPS.updateSchedule,
      marketplaceId,
      {
        ids:{resourceId},
        body,
        approved
      }
    );
  }

  createReservation(
    marketplaceId:string,
    body:unknown,
    approved=false
  ) {
    return this.call(
      OPS.createReservation,
      marketplaceId,
      {
        body,
        approved
      }
    );
  }

  updateReservation(
    marketplaceId:string,
    reservationId:string,
    body:unknown,
    approved=false
  ) {
    return this.call(
      OPS.updateReservation,
      marketplaceId,
      {
        ids:{reservationId},
        body,
        approved
      }
    );
  }

  cancelReservation(
    marketplaceId:string,
    reservationId:string,
    approved=false
  ) {
    return this.call(
      OPS.cancelReservation,
      marketplaceId,
      {
        ids:{reservationId},
        approved
      }
    );
  }

  getJobAppointmentSlots(
    marketplaceId:string,
    serviceJobId:string,
    query:Record<string,string|number|boolean|undefined>={}
  ) {
    return this.call(
      OPS.jobSlots,
      marketplaceId,
      {
        ids:{serviceJobId},
        query
      }
    );
  }

  getAppointmentSlots(
    marketplaceId:string,
    query:Record<string,string|number|boolean|undefined>={}
  ) {
    return this.call(
      OPS.appointmentSlots,
      marketplaceId,
      {query}
    );
  }

  createDocumentUploadDestination(
    marketplaceId:string,
    body:unknown
  ) {
    return this.call(
      OPS.uploadDestination,
      marketplaceId,
      {body}
    );
  }
}
