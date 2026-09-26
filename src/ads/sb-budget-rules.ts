import { assertExecutionAllowed } from '../core/policy.js';
import {
  deepSubsetMismatches,
  verificationEvidence
} from '../core/verification.js';
import type { AdsClient, AdsOperation } from './client.js';
import type {
  SpBudgetRuleDetails
} from './sp-budget-rules.js';

// Sponsored Brands budget rules.
// Contract: amzn/ads-advanced-tools-docs Postman collection
// (Amazon_Ads_API.postman_collection.json), "Budget rules" / "SB" section:
//   POST /sb/budgetRules                          create
//   GET  /sb/budgetRules                          list
//   GET  /sb/budgetRules/{budgetRuleId}           read-back
//   GET  /sb/budgetRules/{budgetRuleId}/campaigns campaigns using a rule
// NOTE: the official collection has NO PUT /sb/budgetRules/{budgetRuleId}.
// Its SB "Update budget rules" entry points at PUT /sp/budgetRules, so no
// SB-scoped update tool is implemented here — the path was not invented.

function budgetOp(
  id:string,
  method:AdsOperation['method'],
  path:string,
  risk:AdsOperation['risk']='read'
):AdsOperation {
  return {
    id:`ads.sb.budgetRules.${id}`,
    method,
    path,
    risk,
    defaultRatePerSecond:1,
    defaultBurst:5
  };
}

export const OPS= {
  createBudgetRules:budgetOp(
    'create',
    'POST',
    '/sb/budgetRules',
    'high-risk-write'
  ),
  listBudgetRules:budgetOp(
    'list',
    'GET',
    '/sb/budgetRules'
  ),
  getBudgetRule:budgetOp(
    'get',
    'GET',
    '/sb/budgetRules/{budgetRuleId}'
  )
} as const;

function idString(value:unknown):string|undefined {
  if(
    typeof value==='string' ||
    typeof value==='number'
  ){
    return String(value);
  }
  return undefined;
}

export class SponsoredBrandsBudgetRulesService {
  constructor(private readonly client:AdsClient) {}

  async createBudgetRules(
    profileId:string,
    input:{
      budgetRulesDetails:SpBudgetRuleDetails[];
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
      {
        body:{budgetRulesDetails:input.budgetRulesDetails}
      }
    );

    const createdIds=result
      .map(row=>idString(row.ruleId))
      .filter((id):id is string=>id!==undefined);
    if(createdIds.length!==input.budgetRulesDetails.length){
      throw new Error(
        'SB budget rule create returned '+
        result.length+
        ' rows for '+
        input.budgetRulesDetails.length+
        ' requested rules: '+
        JSON.stringify(result)
      );
    }

    const mismatches:string[]=[];
    const readBack:Record<string,unknown>[]=[];
    for(let i=0;i<createdIds.length;i++){
      const rule=await this.getBudgetRule(
        profileId,
        createdIds[i]
      );
      readBack.push(rule);
      mismatches.push(
        ...deepSubsetMismatches(
          rule,
          {name:input.budgetRulesDetails[i].name},
          '$.budgetRules['+i+']'
        )
      );
    }

    return {
      result,
      ruleIds:createdIds,
      ...verificationEvidence(readBack,mismatches)
    };
  }

  listBudgetRules(
    profileId:string,
    input:{
      pageSize?:number;
    }={}
  ) {
    return this.client.request<
      Array<Record<string,unknown>>
    >(
      OPS.listBudgetRules,
      profileId,
      {
        query:{pageSize:input.pageSize}
      }
    );
  }

  getBudgetRule(
    profileId:string,
    budgetRuleId:string|number
  ) {
    return this.client.request<
      Record<string,unknown>
    >(
      {
        ...OPS.getBudgetRule,
        path:OPS.getBudgetRule.path.replace(
          '{budgetRuleId}',
          encodeURIComponent(String(budgetRuleId))
        )
      },
      profileId
    );
  }
}
