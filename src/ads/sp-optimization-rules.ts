import { assertExecutionAllowed } from '../core/policy.js';
import {
  deepSubsetMismatches,
  verificationEvidence
} from '../core/verification.js';
import type { AdsClient, AdsOperation } from './client.js';

// Sponsored Products optimization (campaign optimization) rules.
// Contract: Amazon Ads API SP v3 campaign optimization rules endpoints.
// These endpoints use the versioned media type
// application/vnd.optimizationrules.v1+json as BOTH the Content-Type and
// the Accept header:
//   POST   /sp/rules/campaignOptimization                 create
//   PUT    /sp/rules/campaignOptimization                 update
//   GET    /sp/rules/campaignOptimization/{campaignOptimizationId}  read
//   DELETE /sp/rules/campaignOptimization/{campaignOptimizationId}  delete
//   POST   /sp/rules/campaignOptimization/eligibility     eligibility
//   POST   /sp/rules/campaignOptimization/state           states
//   POST   /sp/campaigns/{campaignId}/optimizationRules   associate

export const OPTIMIZATION_RULES_MEDIA_TYPE=
  'application/vnd.optimizationrules.v1+json';

function op(
  id:string,
  method:AdsOperation['method'],
  path:string,
  risk:AdsOperation['risk']='read'
):AdsOperation {
  return {
    id:`ads.sp.optimizationRules.${id}.v3`,
    method,
    path,
    risk,
    defaultRatePerSecond:1,
    defaultBurst:5
  };
}

export const OPS= {
  createRule:op(
    'create',
    'POST',
    '/sp/rules/campaignOptimization',
    'high-risk-write'
  ),
  updateRule:op(
    'update',
    'PUT',
    '/sp/rules/campaignOptimization',
    'high-risk-write'
  ),
  getRule:op(
    'get',
    'GET',
    '/sp/rules/campaignOptimization/{campaignOptimizationId}'
  ),
  deleteRule:op(
    'delete',
    'DELETE',
    '/sp/rules/campaignOptimization/{campaignOptimizationId}',
    'high-risk-write'
  ),
  eligibility:op(
    'eligibility',
    'POST',
    '/sp/rules/campaignOptimization/eligibility'
  ),
  ruleStates:op(
    'state',
    'POST',
    '/sp/rules/campaignOptimization/state'
  ),
  associateRules:op(
    'associate',
    'POST',
    '/sp/campaigns/{campaignId}/optimizationRules',
    'high-risk-write'
  )
} as const;

function versionedHeaders():Record<string,string> {
  return {
    Accept:OPTIMIZATION_RULES_MEDIA_TYPE,
    'Content-Type':OPTIMIZATION_RULES_MEDIA_TYPE
  };
}

function bind(path:string,id:string|number):string {
  return path.replace(
    '{campaignOptimizationId}',
    encodeURIComponent(String(id))
  ).replace(
    '{campaignId}',
    encodeURIComponent(String(id))
  );
}

export class SponsoredProductsOptimizationRulesService {
  constructor(private readonly client:AdsClient) {}

  async createOptimizationRule(
    profileId:string,
    input:{
      rule:Record<string,unknown>;
      approved?:boolean;
    }
  ) {
    assertExecutionAllowed({
      risk:'high-risk-write',
      approved:input.approved
    });

    const result=await this.client.request<
      Record<string,unknown>
    >(
      OPS.createRule,
      profileId,
      {
        body:input.rule,
        headers:versionedHeaders()
      }
    );

    const campaignOptimizationId=result.campaignOptimizationId;
    if(
      typeof campaignOptimizationId!=='string' &&
      typeof campaignOptimizationId!=='number'
    ){
      throw new Error(
        'Optimization rule create returned no campaignOptimizationId: '+
        JSON.stringify(result)
      );
    }

    const readBack=await this.getOptimizationRule(
      profileId,
      campaignOptimizationId
    );
    const mismatches=deepSubsetMismatches(
      readBack,
      {ruleName:input.rule.ruleName},
      '$.campaignOptimization'
    );

    return {
      result,
      campaignOptimizationId:String(campaignOptimizationId),
      ...verificationEvidence({rule:readBack},mismatches)
    };
  }

  async updateOptimizationRule(
    profileId:string,
    input:{
      rule:Record<string,unknown>;
      approved?:boolean;
    }
  ) {
    assertExecutionAllowed({
      risk:'high-risk-write',
      approved:input.approved
    });

    const result=await this.client.request<
      Record<string,unknown>
    >(
      OPS.updateRule,
      profileId,
      {
        body:input.rule,
        headers:versionedHeaders()
      }
    );

    const campaignOptimizationId=input.rule.campaignOptimizationId;
    const readBack=(
      typeof campaignOptimizationId==='string' ||
      typeof campaignOptimizationId==='number'
    )
      ? await this.getOptimizationRule(
          profileId,
          campaignOptimizationId
        )
      : undefined;
    const mismatches=readBack
      ? deepSubsetMismatches(
          readBack,
          {ruleName:input.rule.ruleName},
          '$.campaignOptimization'
        )
      : [];

    return {
      result,
      ...verificationEvidence({rule:readBack},mismatches)
    };
  }

  getOptimizationRule(
    profileId:string,
    campaignOptimizationId:string|number
  ) {
    return this.client.request<
      Record<string,unknown>
    >(
      {
        ...OPS.getRule,
        path:bind(OPS.getRule.path,campaignOptimizationId)
      },
      profileId,
      {headers:versionedHeaders()}
    );
  }

  deleteOptimizationRule(
    profileId:string,
    input:{
      campaignOptimizationId:string|number;
      approved?:boolean;
    }
  ) {
    assertExecutionAllowed({
      risk:'high-risk-write',
      approved:input.approved
    });
    return this.client.request<
      Record<string,unknown>
    >(
      {
        ...OPS.deleteRule,
        path:bind(OPS.deleteRule.path,input.campaignOptimizationId)
      },
      profileId,
      {headers:versionedHeaders()}
    );
  }

  optimizationRuleEligibility(
    profileId:string,
    input:{
      payload?:Record<string,unknown>;
    }={}
  ) {
    return this.client.request<
      Record<string,unknown>
    >(
      OPS.eligibility,
      profileId,
      {
        body:input.payload??{},
        headers:versionedHeaders()
      }
    );
  }

  optimizationRuleState(
    profileId:string,
    input:{
      payload?:Record<string,unknown>;
    }={}
  ) {
    return this.client.request<
      Record<string,unknown>
    >(
      OPS.ruleStates,
      profileId,
      {
        body:input.payload??{},
        headers:versionedHeaders()
      }
    );
  }

  async associateOptimizationRules(
    profileId:string,
    input:{
      campaignId:string|number;
      campaignOptimizationIds:Array<string|number>;
      approved?:boolean;
    }
  ) {
    assertExecutionAllowed({
      risk:'high-risk-write',
      approved:input.approved
    });

    const result=await this.client.request<
      Array<Record<string,unknown>>
    >(
      {
        ...OPS.associateRules,
        path:OPS.associateRules.path.replace(
          '{campaignId}',
          encodeURIComponent(String(input.campaignId))
        )
      },
      profileId,
      {
        body:{
          campaignOptimizationIds:input.campaignOptimizationIds
        },
        headers:versionedHeaders()
      }
    );

    return {result};
  }
}
