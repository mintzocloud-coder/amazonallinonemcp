import { assertExecutionAllowed } from '../core/policy.js';
import {
  deepSubsetMismatches,
  verificationEvidence
} from '../core/verification.js';
import type { AdsClient, AdsOperation } from './client.js';

// Sponsored Products v3 budget rules.
// Contract: amzn/ads-advanced-tools-docs Postman collection
// (Amazon_Ads_API.postman_collection.json) — "Budget rules" / "SP" section:
//   POST   /sp/budgetRules                              create
//   PUT    /sp/budgetRules                              update
//   GET    /sp/budgetRules                              list
//   GET    /sp/budgetRules/{budgetRuleId}               read-back
//   POST   /sp/campaigns/{campaignId}/budgetRules       associate rule
//   GET    /sp/campaigns/{campaignId}/budgetRules       rules for a campaign
//   DELETE /sp/campaigns/{campaignId}/budgetRules/{budgetRuleId}  disassociate

export type SpBudgetRuleType='SCHEDULE'|'PERFORMANCE';
export type SpBudgetRuleState='ACTIVE'|'PAUSED';
export type SpBudgetIncreaseType='PERCENT';
export type SpBudgetComparisonOperator=
  |'LESS_THAN_OR_EQUAL_TO'
  |'GREATER_THAN_OR_EQUAL_TO';

export interface SpBudgetRuleDuration {
  dateRangeTypeRuleDuration?:{
    startDate:string;
    endDate:string;
  };
  eventTypeRuleDuration?:{
    eventId:string;
  };
}

export interface SpBudgetRulePerformanceCondition {
  metricName:string;
  threshold:number;
  comparisonOperator:SpBudgetComparisonOperator;
}

export interface SpBudgetRuleDetails {
  name:string;
  ruleType:SpBudgetRuleType;
  duration:SpBudgetRuleDuration;
  recurrence:{
    type:'DAILY';
  };
  budgetIncreaseBy:{
    type:SpBudgetIncreaseType;
    value:number;
  };
  performanceMeasureCondition?:SpBudgetRulePerformanceCondition;
}

export interface SpBudgetRuleUpdateDetails {
  name?:string;
  duration?:SpBudgetRuleDuration;
  recurrence?:{
    type:'DAILY';
  };
  budgetIncreaseBy?:{
    type:SpBudgetIncreaseType;
    value:number;
  };
  performanceMeasureCondition?:SpBudgetRulePerformanceCondition;
}

function budgetOp(
  id:string,
  method:AdsOperation['method'],
  path:string,
  risk:AdsOperation['risk']='high-risk-write'
):AdsOperation {
  return {
    id:`ads.sp.${id}.v3`,
    method,
    path,
    risk,
    defaultRatePerSecond:1,
    defaultBurst:5
  };
}

export const OPS= {
  createBudgetRules:budgetOp(
    'createBudgetRules','POST','/sp/budgetRules'
  ),
  updateBudgetRules:budgetOp(
    'updateBudgetRules','PUT','/sp/budgetRules'
  ),
  listBudgetRules:budgetOp(
    'listBudgetRules','GET','/sp/budgetRules','read'
  ),
  getBudgetRule:budgetOp(
    'getBudgetRule','GET','/sp/budgetRules/{budgetRuleId}','read'
  ),
  associateBudgetRules:budgetOp(
    'associateBudgetRules','POST','/sp/campaigns/{campaignId}/budgetRules'
  ),
  budgetRulesForCampaign:budgetOp(
    'budgetRulesForCampaign','GET','/sp/campaigns/{campaignId}/budgetRules','read'
  ),
  disassociateBudgetRule:budgetOp(
    'disassociateBudgetRule','DELETE','/sp/campaigns/{campaignId}/budgetRules/{budgetRuleId}'
  )
} as const;

function bind(
  path:string,
  params:Record<string,string|number>
):string {
  let out=path;
  for(const [key,value] of Object.entries(params)){
    out=out.replace(
      '{'+key+'}',
      encodeURIComponent(String(value))
    );
  }
  return out;
}

function idString(value:unknown):string|undefined {
  if(
    typeof value==='string' ||
    typeof value==='number'
  ){
    return String(value);
  }
  return undefined;
}

function ruleIdOf(
  row:Record<string,unknown>,
  label:string
):string {
  const rowCode=row?.code;
  if(
    rowCode!==undefined &&
    rowCode!=='SUCCESS'
  ){
    throw new Error(
      label+
      ' failed: '+
      JSON.stringify(row)
    );
  }
  const id=idString(row?.ruleId);
  if(!id){
    throw new Error(
      label+
      ' returned no ruleId'
    );
  }
  return id;
}

function ruleRecordCandidates(
  readBack:Record<string,unknown>
):Record<string,unknown> {
  const details=readBack.ruleDetails;
  return {
    name:readBack.name,
    ruleState:readBack.ruleState,
    ...(details&&typeof details==='object'
      ? details as Record<string,unknown>
      : {})
  };
}

export class SponsoredProductsBudgetRulesService {
  constructor(private readonly client:AdsClient) {}

  listBudgetRules(
    profileId:string,
    input:{
      pageSize?:number;
    }={}
  ) {
    return this.client.request(
      OPS.listBudgetRules,
      profileId,
      {
        query:{
          pageSize:input.pageSize
        }
      }
    );
  }

  getBudgetRule(
    profileId:string,
    budgetRuleId:string|number
  ) {
    return this.client.request<Record<string,unknown>>(
      {
        ...OPS.getBudgetRule,
        path:bind(OPS.getBudgetRule.path,{budgetRuleId})
      },
      profileId
    );
  }

  budgetRulesForCampaign(
    profileId:string,
    campaignId:string|number
  ) {
    return this.client.request<Record<string,unknown>[]>(
      {
        ...OPS.budgetRulesForCampaign,
        path:bind(OPS.budgetRulesForCampaign.path,{campaignId})
      },
      profileId
    );
  }

  async createBudgetRules(
    profileId:string,
    input:{
      rules:SpBudgetRuleDetails[];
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
      OPS.createBudgetRules,
      profileId,
      {body:{budgetRulesDetails:input.rules}}
    );

    const ruleIds=result.map(row=>ruleIdOf(
      row,
      'Sponsored Products budget rule create'
    ));

    const mismatches:string[]=[];
    const readBacks:Record<string,unknown>[]=[];
    for(let i=0;i<ruleIds.length;i++){
      const readBack=await this.getBudgetRule(
        profileId,
        ruleIds[i]
      );
      readBacks.push(readBack);
      mismatches.push(
        ...deepSubsetMismatches(
          ruleRecordCandidates(readBack).name,
          input.rules[i].name,
          '$['+i+'].name'
        ),
        ...deepSubsetMismatches(
          ruleRecordCandidates(readBack).ruleState,
          'ACTIVE',
          '$['+i+'].ruleState'
        )
      );
    }

    return {
      result,
      ruleIds,
      ...verificationEvidence(
        {budgetRules:readBacks},
        mismatches
      )
    };
  }

  async updateBudgetRules(
    profileId:string,
    input:{
      ruleId:string|number;
      ruleState?:SpBudgetRuleState;
      ruleDetails?:SpBudgetRuleUpdateDetails;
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
      OPS.updateBudgetRules,
      profileId,
      {
        body:{
          budgetRulesDetails:[
            {
              ruleId:input.ruleId,
              ...(input.ruleState!==undefined
                ? {ruleState:input.ruleState}
                : {}),
              ...(input.ruleDetails!==undefined
                ? {ruleDetails:input.ruleDetails}
                : {})
            }
          ]
        }
      }
    );

    const readBack=await this.getBudgetRule(
      profileId,
      input.ruleId
    );
    const candidates=ruleRecordCandidates(readBack);

    const mismatches:string[]=[
      ...deepSubsetMismatches(
        candidates.ruleState,
        input.ruleState,
        '$.ruleState'
      )
    ];
    if(input.ruleDetails?.name!==undefined){
      mismatches.push(
        ...deepSubsetMismatches(
          candidates.name,
          input.ruleDetails.name,
          '$.name'
        )
      );
    }

    return {
      result,
      ...verificationEvidence(
        {budgetRule:readBack},
        mismatches
      )
    };
  }

  async associateBudgetRules(
    profileId:string,
    input:{
      campaignId:string|number;
      budgetRuleIds:Array<string|number>;
      approved?:boolean;
    }
  ) {
    assertExecutionAllowed({
      risk:'high-risk-write',
      approved:input.approved
    });

    const result=await this.client.request(
      {
        ...OPS.associateBudgetRules,
        path:bind(
          OPS.associateBudgetRules.path,
          {campaignId:input.campaignId}
        )
      },
      profileId,
      {body:{budgetRuleIds:input.budgetRuleIds.map(String)}}
    );

    const rules=await this.budgetRulesForCampaign(
      profileId,
      input.campaignId
    );
    const present=new Set(
      rules
        .map(row=>idString(row.ruleId))
        .filter((id):id is string=>id!==undefined)
    );

    const mismatches:string[]=[];
    for(const ruleId of input.budgetRuleIds){
      if(!present.has(String(ruleId))){
        mismatches.push(
          'budgetRuleId '+
          String(ruleId)+
          ' not associated with campaign '+
          String(input.campaignId)+
          ' in read-back'
        );
      }
    }

    return {
      result,
      ...verificationEvidence(
        {budgetRules:rules},
        mismatches
      )
    };
  }

  async disassociateBudgetRule(
    profileId:string,
    input:{
      campaignId:string|number;
      budgetRuleId:string|number;
      approved?:boolean;
    }
  ) {
    assertExecutionAllowed({
      risk:'high-risk-write',
      approved:input.approved
    });

    const result=await this.client.request(
      {
        ...OPS.disassociateBudgetRule,
        path:bind(
          OPS.disassociateBudgetRule.path,
          {
            campaignId:input.campaignId,
            budgetRuleId:input.budgetRuleId
          }
        )
      },
      profileId
    );

    const rules=await this.budgetRulesForCampaign(
      profileId,
      input.campaignId
    );
    const present=new Set(
      rules
        .map(row=>idString(row.ruleId))
        .filter((id):id is string=>id!==undefined)
    );

    const mismatches:string[]=[];
    if(present.has(String(input.budgetRuleId))){
      mismatches.push(
        'budgetRuleId '+
        String(input.budgetRuleId)+
        ' still associated with campaign '+
        String(input.campaignId)+
        ' in read-back'
      );
    }

    return {
      result,
      ...verificationEvidence(
        {budgetRules:rules},
        mismatches
      )
    };
  }
}
