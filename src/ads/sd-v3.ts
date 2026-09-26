import { assertExecutionAllowed } from '../core/policy.js';
import {
  deepSubsetMismatches,
  verificationEvidence
} from '../core/verification.js';
import type { AdsClient, AdsOperation } from './client.js';
import type {
  SpBudgetRuleState,
  SpBudgetRuleUpdateDetails
} from './sp-budget-rules.js';

function op(
  id:string,
  method:AdsOperation['method'],
  path:string,
  risk:AdsOperation['risk']='read'
):AdsOperation {
  return {
    id:`ads.sd.${id}.v3`,
    method,
    path,
    risk,
    defaultRatePerSecond:1,
    defaultBurst:5
  };
}

export const OPS= {
  campaigns:op(
    'campaigns',
    'GET',
    '/sd/campaigns'
  ),
  createCampaigns:op(
    'createCampaigns',
    'POST',
    '/sd/campaigns',
    'high-risk-write'
  ),
  adGroups:op(
    'adGroups',
    'GET',
    '/sd/adGroups'
  ),
  createAdGroups:op(
    'createAdGroups',
    'POST',
    '/sd/adGroups',
    'high-risk-write'
  ),
  productAds:op(
    'productAds',
    'GET',
    '/sd/productAds'
  ),
  targets:op(
    'targets',
    'GET',
    '/sd/targets'
  ),
  createTargets:op(
    'createTargets',
    'POST',
    '/sd/targets',
    'high-risk-write'
  ),
  audienceTaxonomy:op(
    'audienceTaxonomy',
    'POST',
    '/audiences/taxonomy/list'
  ),
  // Verified against the Amazon-owned contract
  // (amzn/ads-advanced-tools-docs, Amazon_Ads_API.postman_collection.json,
  // "Update budget rules": PUT /sd/budgetRules). All other SD mutation
  // methods stay gated by the check-tools.mjs SD write guard.
  updateBudgetRules:op(
    'updateBudgetRules',
    'PUT',
    '/sd/budgetRules',
    'high-risk-write'
  ),
  getBudgetRule:op(
    'getBudgetRule',
    'GET',
    '/sd/budgetRules/{budgetRuleId}',
    'read'
  ),
  // SD creatives reference Creative Asset Library assets
  // (assetId + assetVersion). Verified against the Amazon-owned contract
  // (amzn/ads-advanced-tools-docs, Amazon_Ads_API.postman_collection.json,
  // "Creatives": POST /sd/creatives, GET /sd/creatives, PUT /sd/creatives).
  // NOTE: scripts/check-tools.mjs sdV3VerifiedWritePaths must also add
  // '/sd/creatives' — check:tools is outside this task's scope.
  creatives:op(
    'creatives',
    'GET',
    '/sd/creatives'
  ),
  createCreatives:op(
    'createCreatives',
    'POST',
    '/sd/creatives',
    'high-risk-write'
  ),
  updateCreatives:op(
    'updateCreatives',
    'PUT',
    '/sd/creatives',
    'high-risk-write'
  )
} as const;

type SdState='enabled'|'paused';

interface CreateResult {
  code?:string;
  description?:string;
  campaignId?:string|number;
  adGroupId?:string|number;
  adId?:string|number;
  targetId?:string|number;
  creativeId?:string|number;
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

function numericId(
  value:string,
  label:string
):number {
  const n=Number(value);
  if(
    !Number.isSafeInteger(n) ||
    n<=0
  ){
    throw new Error(
      label+
      ' must be a positive safe-integer Amazon Ads ID'
    );
  }
  return n;
}

function createdId(
  result:CreateResult[],
  field:'campaignId'|'adGroupId'|'targetId',
  label:string
):string {
  if(result.length!==1){
    throw new Error(
      label+
      ' expected one create result, got '+
      result.length
    );
  }

  const row=result[0];
  if(
    row?.code!==undefined &&
    row.code!=='SUCCESS'
  ){
    throw new Error(
      label+
      ' failed: '+
      JSON.stringify(row)
    );
  }

  const id=idString(row?.[field]);
  if(!id){
    throw new Error(
      label+
      ' returned no '+field
    );
  }
  return id;
}

function findById(
  values:Record<string,unknown>[],
  field:string,
  id:string
):Record<string,unknown>|undefined {
  return values.find(
    item=>idString(item[field])===id
  );
}

export class SponsoredDisplayV3Service {
  constructor(private readonly client:AdsClient) {}

  listCampaigns(profileId:string) {
    return this.client.request<Record<string,unknown>[]>(
      OPS.campaigns,
      profileId
    );
  }

  async createCampaign(
    profileId:string,
    input:{
      name:string;
      budget:number;
      startDate:string;
      endDate?:string;
      costType:'cpc'|'vcpm';
      tactic:'T00020'|'T00030';
      state?:SdState;
      approved?:boolean;
    }
  ) {
    assertExecutionAllowed({
      risk:'high-risk-write',
      approved:input.approved
    });

    const payload={
      name:input.name,
      budgetType:'daily',
      budget:String(input.budget),
      startDate:input.startDate,
      ...(input.endDate
        ? {endDate:input.endDate}
        : {}),
      costType:input.costType,
      state:input.state??'paused',
      tactic:input.tactic
    };

    const result=await this.client.request<CreateResult[]>(
      OPS.createCampaigns,
      profileId,
      {body:[payload]}
    );

    const campaignId=createdId(
      result,
      'campaignId',
      'Sponsored Display campaign create'
    );

    const campaigns=await this.listCampaigns(
      profileId
    );
    const readBack=findById(
      campaigns,
      'campaignId',
      campaignId
    );

    const mismatches:string[]=[];
    if(!readBack){
      mismatches.push(
        '$.campaigns: created campaignId '+
        campaignId+
        ' not found in read-back'
      );
    }else{
      mismatches.push(
        ...deepSubsetMismatches(
          readBack,
          {
            name:input.name,
            startDate:input.startDate,
            costType:input.costType,
            state:input.state??'paused',
            tactic:input.tactic
          },
          '$.campaign'
        )
      );

      const actualBudget=Number(
        readBack.budget
      );
      if(
        !Number.isFinite(actualBudget) ||
        actualBudget!==input.budget
      ){
        mismatches.push(
          '$.campaign.budget: expected '+
          input.budget+
          ', got '+
          JSON.stringify(readBack.budget)
        );
      }
    }

    return {
      result,
      campaignId,
      ...verificationEvidence(
        {campaign:readBack},
        mismatches
      )
    };
  }

  listAdGroups(profileId:string) {
    return this.client.request<Record<string,unknown>[]>(
      OPS.adGroups,
      profileId
    );
  }

  async createAdGroup(
    profileId:string,
    input:{
      campaignId:string;
      name:string;
      defaultBid:number;
      bidOptimization?:'clicks';
      state?:SdState;
      creativeType?:'IMAGE';
      approved?:boolean;
    }
  ) {
    assertExecutionAllowed({
      risk:'high-risk-write',
      approved:input.approved
    });

    const payload={
      name:input.name,
      campaignId:numericId(
        input.campaignId,
        'campaignId'
      ),
      defaultBid:input.defaultBid,
      bidOptimization:
        input.bidOptimization??'clicks',
      state:input.state??'paused',
      creativeType:
        input.creativeType??'IMAGE'
    };

    const result=await this.client.request<CreateResult[]>(
      OPS.createAdGroups,
      profileId,
      {body:[payload]}
    );

    const adGroupId=createdId(
      result,
      'adGroupId',
      'Sponsored Display ad-group create'
    );

    const adGroups=await this.listAdGroups(
      profileId
    );
    const readBack=findById(
      adGroups,
      'adGroupId',
      adGroupId
    );

    const mismatches:string[]=[];
    if(!readBack){
      mismatches.push(
        '$.adGroups: created adGroupId '+
        adGroupId+
        ' not found in read-back'
      );
    }else{
      mismatches.push(
        ...deepSubsetMismatches(
          readBack,
          {
            name:input.name,
            state:input.state??'paused'
          },
          '$.adGroup'
        )
      );

      if(
        idString(readBack.campaignId)!==
        input.campaignId
      ){
        mismatches.push(
          '$.adGroup.campaignId: expected '+
          JSON.stringify(input.campaignId)+
          ', got '+
          JSON.stringify(readBack.campaignId)
        );
      }
    }

    return {
      result,
      adGroupId,
      ...verificationEvidence(
        {adGroup:readBack},
        mismatches
      )
    };
  }

  listProductAds(profileId:string) {
    return this.client.request<Record<string,unknown>[]>(
      OPS.productAds,
      profileId
    );
  }

  listCreatives(profileId:string) {
    return this.client.request<Record<string,unknown>[]>(
      OPS.creatives,
      profileId
    );
  }

  async createCreatives(
    profileId:string,
    input:{
      creatives:Array<{
        assetId:string;
        assetVersion:string;
        adGroupId?:string|number;
        creativeType?:string;
        state?:SdState;
      } & Record<string,unknown>>;
      approved?:boolean;
    }
  ) {
    assertExecutionAllowed({
      risk:'high-risk-write',
      approved:input.approved
    });

    const result=await this.client.request<CreateResult[]>(
      OPS.createCreatives,
      profileId,
      {body:input.creatives}
    );

    const createdIds:string[]=[];
    for(let i=0;i<result.length;i++){
      const row=result[i];
      if(row?.code!==undefined&&row.code!=='SUCCESS'){
        throw new Error(
          'Sponsored Display creative create failed: '+
          JSON.stringify(row)
        );
      }
      const id=idString(row?.creativeId);
      if(id)createdIds.push(id);
    }

    const creatives=await this.listCreatives(profileId);
    const mismatches:string[]=[];
    if(createdIds.length>0){
      for(const id of createdIds){
        if(!findById(creatives,'creativeId',id)){
          mismatches.push(
            '$.creatives: created creativeId '+
            id+
            ' not found in read-back'
          );
        }
      }
    }

    return {
      result,
      creativeIds:createdIds,
      ...verificationEvidence(
        {creatives},
        mismatches
      )
    };
  }

  async updateCreatives(
    profileId:string,
    input:{
      creatives:Array<{
        creativeId:string|number;
      } & Record<string,unknown>>;
      approved?:boolean;
    }
  ) {
    assertExecutionAllowed({
      risk:'high-risk-write',
      approved:input.approved
    });

    const result=await this.client.request<CreateResult[]>(
      OPS.updateCreatives,
      profileId,
      {body:input.creatives}
    );

    for(const row of result){
      if(row?.code!==undefined&&row.code!=='SUCCESS'){
        throw new Error(
          'Sponsored Display creative update failed: '+
          JSON.stringify(row)
        );
      }
    }

    const creatives=await this.listCreatives(profileId);
    const mismatches:string[]=[];
    for(const expected of input.creatives){
      const id=String(expected.creativeId);
      const row=findById(creatives,'creativeId',id);
      if(!row){
        mismatches.push(
          '$.creatives: creativeId '+
          id+
          ' not found in read-back'
        );
        continue;
      }
      mismatches.push(
        ...deepSubsetMismatches(
          row,
          expected.state!==undefined
            ? {state:expected.state}
            : {},
          '$.creatives['+id+']'
        )
      );
    }

    return {
      result,
      ...verificationEvidence(
        {creatives},
        mismatches
      )
    };
  }

  listTargets(profileId:string) {
    return this.client.request<Record<string,unknown>[]>(
      OPS.targets,
      profileId
    );
  }

  async createAudienceTarget(
    profileId:string,
    input:{
      adGroupId:string;
      audienceId:string;
      bid:number;
      state?:SdState;
      approved?:boolean;
    }
  ) {
    assertExecutionAllowed({
      risk:'high-risk-write',
      approved:input.approved
    });

    const payload={
      expression:[{
        type:'audience',
        value:[{
          type:'audienceSameAs',
          value:input.audienceId
        }]
      }],
      bid:String(input.bid),
      adGroupId:numericId(
        input.adGroupId,
        'adGroupId'
      ),
      expressionType:'manual',
      state:input.state??'paused'
    };

    const result=await this.client.request<CreateResult[]>(
      OPS.createTargets,
      profileId,
      {body:[payload]}
    );

    const targetId=createdId(
      result,
      'targetId',
      'Sponsored Display audience target create'
    );

    const targets=await this.listTargets(
      profileId
    );
    const readBack=findById(
      targets,
      'targetId',
      targetId
    );

    const mismatches:string[]=[];
    if(!readBack){
      mismatches.push(
        '$.targets: created targetId '+
        targetId+
        ' not found in read-back'
      );
    }else{
      if(
        idString(readBack.adGroupId)!==
        input.adGroupId
      ){
        mismatches.push(
          '$.target.adGroupId: expected '+
          JSON.stringify(input.adGroupId)+
          ', got '+
          JSON.stringify(readBack.adGroupId)
        );
      }

      mismatches.push(
        ...deepSubsetMismatches(
          readBack.state,
          input.state??'paused',
          '$.target.state'
        ),
        ...deepSubsetMismatches(
          readBack.expressionType,
          'manual',
          '$.target.expressionType'
        )
      );
    }

    return {
      result,
      targetId,
      ...verificationEvidence(
        {target:readBack},
        mismatches
      )
    };
  }

  listAudienceTaxonomy(
    profileId:string,
    categoryPath:string[]=[]
  ) {
    return this.client.request(
      OPS.audienceTaxonomy,
      profileId,
      {
        body:{
          adType:'SD',
          categoryPath
        }
      }
    );
  }

  async updateBudgetRule(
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

    const readBack=await this.client.request<Record<string,unknown>>(
      {
        ...OPS.getBudgetRule,
        path:OPS.getBudgetRule.path.replace(
          '{budgetRuleId}',
          encodeURIComponent(String(input.ruleId))
        )
      },
      profileId
    );

    const readBackDetails=readBack.ruleDetails;
    const candidates:Record<string,unknown>={
      name:readBack.name,
      ruleState:readBack.ruleState,
      ...(readBackDetails&&typeof readBackDetails==='object'
        ? readBackDetails as Record<string,unknown>
        : {})
    };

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
}
