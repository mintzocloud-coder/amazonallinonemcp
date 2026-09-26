import { assertExecutionAllowed } from '../core/policy.js';
import {
  deepSubsetMismatches,
  verificationEvidence
} from '../core/verification.js';
import type { AdsClient, AdsOperation } from './client.js';

// Amazon Marketing Cloud (AMC) reporting + audiences.
// Contract: official Amazon Ads Advanced Tools Center guides
// (advertising.amazon.com/API/docs/en-us/guides/amazon-marketing-cloud/):
//   Workflows
//     POST   /amc/reporting/{instanceId}/workflows                  create
//     GET    /amc/reporting/{instanceId}/workflows                  list
//     GET    /amc/reporting/{instanceId}/workflows/{workflowId}     read
//     PUT    /amc/reporting/{instanceId}/workflows/{workflowId}     update
//     DELETE /amc/reporting/{instanceId}/workflows/{workflowId}     delete
//   Schedules
//     POST   /amc/reporting/{instanceId}/schedules                  create
//     GET    /amc/reporting/{instanceId}/schedules                  list
//     GET    /amc/reporting/{instanceId}/schedules/{scheduleId}     read
//     PUT    /amc/reporting/{instanceId}/schedules/{scheduleId}     update
//   Audiences (data-provider / audience-management service)
//     GET    /amc/audiences/connections/terms                       terms status
//     GET    /amc/audiences/metadata/{audienceId}                   read metadata
//
// Deliberately NOT implemented (no officially-published contract verified):
//   - Workflow executions (on-demand runs): the official guides reference
//     "Workflow Execution resources" but publish no exact method + path in the
//     guides reachable for verification, so no endpoint is wired here. Use
//     schedules to run queries; results land in the instance S3 bucket.
//   - Audience write operations (PATCH terms, POST/PUT metadata, POST lookalike,
//     POST records): official paths exist but the exact request-body schemas
//     are not published in the verified guides, and PATCH terms accepts legal
//     terms — a consequential action that must never be automated silently.

function op(
  id:string,
  method:AdsOperation['method'],
  path:string,
  risk:AdsOperation['risk']='read'
):AdsOperation {
  return {
    id:`ads.amc.${id}`,
    method,
    path,
    risk,
    defaultRatePerSecond:1,
    defaultBurst:5
  };
}

export const OPS= {
  createWorkflow:op(
    'createWorkflow',
    'POST',
    '/amc/reporting/{instanceId}/workflows',
    'high-risk-write'
  ),
  listWorkflows:op(
    'listWorkflows',
    'GET',
    '/amc/reporting/{instanceId}/workflows'
  ),
  getWorkflow:op(
    'getWorkflow',
    'GET',
    '/amc/reporting/{instanceId}/workflows/{workflowId}'
  ),
  updateWorkflow:op(
    'updateWorkflow',
    'PUT',
    '/amc/reporting/{instanceId}/workflows/{workflowId}',
    'high-risk-write'
  ),
  deleteWorkflow:op(
    'deleteWorkflow',
    'DELETE',
    '/amc/reporting/{instanceId}/workflows/{workflowId}',
    'high-risk-write'
  ),
  createSchedule:op(
    'createSchedule',
    'POST',
    '/amc/reporting/{instanceId}/schedules',
    'high-risk-write'
  ),
  listSchedules:op(
    'listSchedules',
    'GET',
    '/amc/reporting/{instanceId}/schedules'
  ),
  getSchedule:op(
    'getSchedule',
    'GET',
    '/amc/reporting/{instanceId}/schedules/{scheduleId}'
  ),
  updateSchedule:op(
    'updateSchedule',
    'PUT',
    '/amc/reporting/{instanceId}/schedules/{scheduleId}',
    'high-risk-write'
  ),
  getTerms:op(
    'getTerms',
    'GET',
    '/amc/audiences/connections/terms'
  ),
  getAudienceMetadata:op(
    'getAudienceMetadata',
    'GET',
    '/amc/audiences/metadata/{audienceId}'
  )
} as const;

function bind(
  path:string,
  params:Record<string,string|number>
):string {
  let resolved=path;
  for(const [key,value] of Object.entries(params)){
    resolved=resolved.replace(
      `{${key}}`,
      encodeURIComponent(String(value))
    );
  }
  return resolved;
}

// Official AMC samples send the advertiser + marketplace as headers
// (Amazon-Advertising-API-AdvertiserId / Amazon-Advertising-API-MarketplaceId)
// alongside the standard client-id + bearer token headers.
function amcHeaders(input:{
  advertiserId?:string;
  marketplaceId?:string;
}):Record<string,string>|undefined {
  const headers:Record<string,string>={};
  if(input.advertiserId!==undefined){
    headers['Amazon-Advertising-API-AdvertiserId']=input.advertiserId;
  }
  if(input.marketplaceId!==undefined){
    headers['Amazon-Advertising-API-MarketplaceId']=input.marketplaceId;
  }
  return Object.keys(headers).length?headers:undefined;
}

// Per the official create-workflow guide, valid workflow IDs contain
// alphanumeric characters plus ".", "-" and "_" only (no spaces).
const WORKFLOW_ID_PATTERN=/^[A-Za-z0-9._-]+$/;

function assertWorkflowId(workflowId:string):void {
  if(!WORKFLOW_ID_PATTERN.test(workflowId)){
    throw new Error(
      'Invalid AMC workflowId: use only letters, digits, ".", "-" and "_"'
    );
  }
}

export interface AmcContext {
  advertiserId?:string;
  marketplaceId?:string;
}

export interface AmcWorkflowCreateInput extends AmcContext {
  instanceId:string;
  workflowId:string;
  sqlQuery:string;
  distinctUserCountColumn?:string;
  filteredMetricsDiscriminatorColumn?:string;
  filteredReasonColumn?:string;
}

export interface AmcWorkflowUpdateInput extends AmcContext {
  instanceId:string;
  workflowId:string;
  sqlQuery:string;
  distinctUserCountColumn?:string;
  filteredMetricsDiscriminatorColumn?:string;
  filteredReasonColumn?:string;
}

export interface AmcScheduleCreateInput extends AmcContext {
  instanceId:string;
  scheduleId:string;
  workflowId:string;
  aggregationPeriod?:string;
  aggregationStartDay?:string;
  aggregationHourUtc?:number;
  scheduleEnabled?:boolean;
}

export interface AmcScheduleUpdateInput extends AmcContext {
  instanceId:string;
  scheduleId:string;
  aggregationPeriod?:string;
  aggregationStartDay?:string;
  aggregationHourUtc?:number;
  scheduleEnabled?:boolean;
}

export class AmcService {
  constructor(private readonly client:AdsClient) {}

  private workflowBody(input:{
    workflowId?:string;
    sqlQuery:string;
    distinctUserCountColumn?:string;
    filteredMetricsDiscriminatorColumn?:string;
    filteredReasonColumn?:string;
  }):Record<string,unknown> {
    return {
      ...(input.workflowId!==undefined
        ? {workflowId:input.workflowId}
        : {}),
      sqlQuery:input.sqlQuery,
      ...(input.distinctUserCountColumn!==undefined
        ? {distinctUserCountColumn:input.distinctUserCountColumn}
        : {}),
      ...(input.filteredMetricsDiscriminatorColumn!==undefined
        ? {
          filteredMetricsDiscriminatorColumn:
            input.filteredMetricsDiscriminatorColumn
        }
        : {}),
      ...(input.filteredReasonColumn!==undefined
        ? {filteredReasonColumn:input.filteredReasonColumn}
        : {})
    };
  }

  private scheduleBody(input:{
    scheduleId?:string;
    workflowId?:string;
    aggregationPeriod?:string;
    aggregationStartDay?:string;
    aggregationHourUtc?:number;
    scheduleEnabled?:boolean;
  }):Record<string,unknown> {
    return {
      ...(input.scheduleId!==undefined
        ? {scheduleId:input.scheduleId}
        : {}),
      ...(input.workflowId!==undefined
        ? {workflowId:input.workflowId}
        : {}),
      ...(input.aggregationPeriod!==undefined
        ? {aggregationPeriod:input.aggregationPeriod}
        : {}),
      ...(input.aggregationStartDay!==undefined
        ? {aggregationStartDay:input.aggregationStartDay}
        : {}),
      ...(input.aggregationHourUtc!==undefined
        ? {aggregationHourUtc:input.aggregationHourUtc}
        : {}),
      ...(input.scheduleEnabled!==undefined
        ? {scheduleEnabled:input.scheduleEnabled}
        : {})
    };
  }

  async createWorkflow(
    profileId:string,
    input:AmcWorkflowCreateInput & {approved?:boolean}
  ) {
    assertExecutionAllowed({
      risk:'high-risk-write',
      approved:input.approved
    });
    assertWorkflowId(input.workflowId);

    const result=await this.client.request<
      Record<string,unknown>
    >(
      {
        ...OPS.createWorkflow,
        path:bind(OPS.createWorkflow.path,{instanceId:input.instanceId})
      },
      profileId,
      {
        body:this.workflowBody(input),
        headers:amcHeaders(input)
      }
    );

    const readBack=await this.getWorkflow(
      profileId,
      input.instanceId,
      input.workflowId,
      input
    );
    const mismatches=deepSubsetMismatches(
      readBack,
      {sqlQuery:input.sqlQuery},
      '$.workflow'
    );

    return {
      result,
      workflowId:input.workflowId,
      ...verificationEvidence({workflow:readBack},mismatches)
    };
  }

  listWorkflows(
    profileId:string,
    instanceId:string,
    context:AmcContext={}
  ) {
    return this.client.request<
      Array<Record<string,unknown>>
    >(
      {
        ...OPS.listWorkflows,
        path:bind(OPS.listWorkflows.path,{instanceId})
      },
      profileId,
      {headers:amcHeaders(context)}
    );
  }

  getWorkflow(
    profileId:string,
    instanceId:string,
    workflowId:string,
    context:AmcContext={}
  ) {
    return this.client.request<
      Record<string,unknown>
    >(
      {
        ...OPS.getWorkflow,
        path:bind(OPS.getWorkflow.path,{instanceId,workflowId})
      },
      profileId,
      {headers:amcHeaders(context)}
    );
  }

  async updateWorkflow(
    profileId:string,
    input:AmcWorkflowUpdateInput & {approved?:boolean}
  ) {
    assertExecutionAllowed({
      risk:'high-risk-write',
      approved:input.approved
    });
    assertWorkflowId(input.workflowId);

    const result=await this.client.request<
      Record<string,unknown>
    >(
      {
        ...OPS.updateWorkflow,
        path:bind(OPS.updateWorkflow.path,{
          instanceId:input.instanceId,
          workflowId:input.workflowId
        })
      },
      profileId,
      {
        body:this.workflowBody(input),
        headers:amcHeaders(input)
      }
    );

    const readBack=await this.getWorkflow(
      profileId,
      input.instanceId,
      input.workflowId,
      input
    );
    const mismatches=deepSubsetMismatches(
      readBack,
      {sqlQuery:input.sqlQuery},
      '$.workflow'
    );

    return {
      result,
      workflowId:input.workflowId,
      ...verificationEvidence({workflow:readBack},mismatches)
    };
  }

  async deleteWorkflow(
    profileId:string,
    input:{
      instanceId:string;
      workflowId:string;
      approved?:boolean;
    } & AmcContext
  ) {
    assertExecutionAllowed({
      risk:'high-risk-write',
      approved:input.approved
    });
    assertWorkflowId(input.workflowId);

    const result=await this.client.request<
      Record<string,unknown>
    >(
      {
        ...OPS.deleteWorkflow,
        path:bind(OPS.deleteWorkflow.path,{
          instanceId:input.instanceId,
          workflowId:input.workflowId
        })
      },
      profileId,
      {headers:amcHeaders(input)}
    );

    // No read-back: the resource is deleted, so a confirming GET would 404.
    return {result,workflowId:input.workflowId,deleted:true};
  }

  async createSchedule(
    profileId:string,
    input:AmcScheduleCreateInput & {approved?:boolean}
  ) {
    assertExecutionAllowed({
      risk:'high-risk-write',
      approved:input.approved
    });

    const result=await this.client.request<
      Record<string,unknown>
    >(
      {
        ...OPS.createSchedule,
        path:bind(OPS.createSchedule.path,{instanceId:input.instanceId})
      },
      profileId,
      {
        body:this.scheduleBody(input),
        headers:amcHeaders(input)
      }
    );

    const readBack=await this.getSchedule(
      profileId,
      input.instanceId,
      input.scheduleId,
      input
    );
    const mismatches=deepSubsetMismatches(
      readBack,
      {workflowId:input.workflowId},
      '$.schedule'
    );

    return {
      result,
      scheduleId:input.scheduleId,
      ...verificationEvidence({schedule:readBack},mismatches)
    };
  }

  listSchedules(
    profileId:string,
    instanceId:string,
    context:AmcContext={}
  ) {
    return this.client.request<
      Array<Record<string,unknown>>
    >(
      {
        ...OPS.listSchedules,
        path:bind(OPS.listSchedules.path,{instanceId})
      },
      profileId,
      {headers:amcHeaders(context)}
    );
  }

  getSchedule(
    profileId:string,
    instanceId:string,
    scheduleId:string,
    context:AmcContext={}
  ) {
    return this.client.request<
      Record<string,unknown>
    >(
      {
        ...OPS.getSchedule,
        path:bind(OPS.getSchedule.path,{instanceId,scheduleId})
      },
      profileId,
      {headers:amcHeaders(context)}
    );
  }

  async updateSchedule(
    profileId:string,
    input:AmcScheduleUpdateInput & {approved?:boolean}
  ) {
    assertExecutionAllowed({
      risk:'high-risk-write',
      approved:input.approved
    });

    const result=await this.client.request<
      Record<string,unknown>
    >(
      {
        ...OPS.updateSchedule,
        path:bind(OPS.updateSchedule.path,{
          instanceId:input.instanceId,
          scheduleId:input.scheduleId
        })
      },
      profileId,
      {
        body:this.scheduleBody(input),
        headers:amcHeaders(input)
      }
    );

    const readBack=await this.getSchedule(
      profileId,
      input.instanceId,
      input.scheduleId,
      input
    );
    const mismatches=deepSubsetMismatches(
      readBack,
      this.scheduleBody(input),
      '$.schedule'
    );

    return {
      result,
      scheduleId:input.scheduleId,
      ...verificationEvidence({schedule:readBack},mismatches)
    };
  }

  getTerms(profileId:string,context:AmcContext={}) {
    return this.client.request<
      Record<string,unknown>
    >(
      OPS.getTerms,
      profileId,
      {headers:amcHeaders(context)}
    );
  }

  getAudienceMetadata(
    profileId:string,
    audienceId:string,
    context:AmcContext={}
  ) {
    return this.client.request<
      Record<string,unknown>
    >(
      {
        ...OPS.getAudienceMetadata,
        path:bind(OPS.getAudienceMetadata.path,{audienceId})
      },
      profileId,
      {headers:amcHeaders(context)}
    );
  }
}
