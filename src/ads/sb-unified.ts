import { assertExecutionAllowed } from '../core/policy.js';
import {
  deepSubsetMismatches,
  verificationEvidence
} from '../core/verification.js';
import type { AdsClient, AdsOperation } from './client.js';

function op(
  id:string,
  path:string,
  risk:AdsOperation['risk']='read'
):AdsOperation {
  return {
    id:`ads.sb.unified.${id}.v1`,
    method:'POST',
    path,
    risk,
    defaultRatePerSecond:1,
    defaultBurst:5
  };
}

const OPS={
  queryCampaigns:op(
    'queryCampaigns',
    '/adsApi/v1/query/campaigns'
  ),
  updateCampaigns:op(
    'updateCampaigns',
    '/adsApi/v1/update/campaigns',
    'high-risk-write'
  ),
  queryAdGroups:op(
    'queryAdGroups',
    '/adsApi/v1/query/adGroups'
  ),
  updateAdGroups:op(
    'updateAdGroups',
    '/adsApi/v1/update/adGroups',
    'high-risk-write'
  ),
  queryAds:op(
    'queryAds',
    '/adsApi/v1/query/ads'
  ),
  updateAds:op(
    'updateAds',
    '/adsApi/v1/update/ads',
    'high-risk-write'
  ),
  queryTargets:op(
    'queryTargets',
    '/adsApi/v1/query/targets'
  ),
  updateTargets:op(
    'updateTargets',
    '/adsApi/v1/update/targets',
    'high-risk-write'
  )
} as const;

const adProductFilter={
  include:['SPONSORED_BRANDS']
} as const;

type State='ENABLED'|'PAUSED'|'ARCHIVED';
type UpdateState='ENABLED'|'PAUSED';

interface MultiStatus {
  success?:unknown[];
  error?:Array<{
    index?:number;
    errors?:unknown[];
  }>;
}

function assertNoErrors(
  response:MultiStatus,
  label:string
):void {
  if((response.error?.length??0)>0){
    throw new Error(
      label+
      ' returned partial/error response: '+
      JSON.stringify(response.error)
    );
  }
}

function only<T>(
  values:T[],
  label:string
):T {
  if(values.length!==1){
    throw new Error(
      label+
      ' read-back expected exactly one resource, got '+
      values.length
    );
  }
  return values[0];
}

export class SponsoredBrandsUnifiedService {
  constructor(private readonly client:AdsClient) {}

  private request<T>(
    operation:AdsOperation,
    profileId:string,
    body:unknown
  ):Promise<T> {
    return this.client.request<T>(
      operation,
      profileId,
      {
        body,
        headerMode:'unified'
      }
    );
  }

  listCampaigns(
    profileId:string,
    input:{
      campaignIds?:string[];
      states?:State[];
      goals?:Array<'AWARENESS'|'CONSIDERATION'|'CONVERSIONS'>;
      names?:string[];
      nameMatchType?:'BROAD_MATCH'|'EXACT_MATCH';
      portfolioIds?:string[];
      maxResults?:number;
      nextToken?:string;
    }={}
  ) {
    return this.request<{
      campaigns?:Record<string,unknown>[];
      nextToken?:string;
    }>(
      OPS.queryCampaigns,
      profileId,
      {
        adProductFilter,
        ...(input.campaignIds?.length
          ? {campaignIdFilter:{include:input.campaignIds}}
          : {}),
        ...(input.states?.length
          ? {stateFilter:{include:input.states}}
          : {}),
        ...(input.goals?.length
          ? {goalFilter:{include:input.goals}}
          : {}),
        ...(input.names?.length
          ? {
              nameFilter:{
                include:input.names,
                queryTermMatchType:
                  input.nameMatchType??'EXACT_MATCH'
              }
            }
          : {}),
        ...(input.portfolioIds?.length
          ? {portfolioIdFilter:{include:input.portfolioIds}}
          : {}),
        maxResults:input.maxResults??100,
        nextToken:input.nextToken
      }
    );
  }

  async getCampaign(
    profileId:string,
    campaignId:string
  ):Promise<Record<string,unknown>> {
    const result=await this.listCampaigns(
      profileId,
      {
        campaignIds:[campaignId],
        maxResults:10
      }
    );
    return only(
      result.campaigns??[],
      'Sponsored Brands campaign'
    );
  }

  async updateCampaign(
    profileId:string,
    input:{
      campaignId:string;
      name?:string;
      state?:UpdateState;
      startDateTime?:string;
      endDateTime?:string|null;
      portfolioId?:string|null;
      budgetValue?:number;
      budgetRecurrence?:'DAILY'|'LIFETIME';
      bidStrategy?:'MANUAL'|'SALES_UP_AND_DOWN';
      placementBidAdjustments?:Array<{
        placement:
          |'HOME_PAGE'
          |'PRODUCT_PAGE'
          |'REST_OF_SEARCH'
          |'TOP_OF_SEARCH';
        percentage:number;
      }>;
      approved?:boolean;
    }
  ) {
    assertExecutionAllowed({
      risk:'high-risk-write',
      approved:input.approved
    });

    const campaign:Record<string,unknown>={
      campaignId:input.campaignId,
      ...(input.name!==undefined
        ? {name:input.name}
        : {}),
      ...(input.state!==undefined
        ? {state:input.state}
        : {}),
      ...(input.startDateTime!==undefined
        ? {startDateTime:input.startDateTime}
        : {}),
      ...(input.endDateTime!==undefined
        ? {endDateTime:input.endDateTime}
        : {}),
      ...(input.portfolioId!==undefined
        ? {portfolioId:input.portfolioId}
        : {})
    };

    if(input.budgetValue!==undefined){
      campaign.budgets=[{
        budgetType:'MONETARY',
        budgetValue:{
          monetaryBudgetValue:{
            monetaryBudget:{
              value:input.budgetValue
            }
          }
        },
        recurrenceTimePeriod:
          input.budgetRecurrence??'DAILY'
      }];
    }

    if(
      input.bidStrategy!==undefined ||
      input.placementBidAdjustments!==undefined
    ){
      campaign.optimizations={
        bidSettings:{
          ...(input.bidStrategy!==undefined
            ? {bidStrategy:input.bidStrategy}
            : {}),
          ...(input.placementBidAdjustments!==undefined
            ? {
                bidAdjustments:{
                  placementBidAdjustments:
                    input.placementBidAdjustments
                }
              }
            : {})
        }
      };
    }

    const result=await this.request<MultiStatus>(
      OPS.updateCampaigns,
      profileId,
      {campaigns:[campaign]}
    );
    assertNoErrors(
      result,
      'Sponsored Brands campaign update'
    );

    const readBack=await this.getCampaign(
      profileId,
      input.campaignId
    );

    const expected:Record<string,unknown>={
      campaignId:input.campaignId,
      ...(input.name!==undefined
        ? {name:input.name}
        : {}),
      ...(input.state!==undefined
        ? {state:input.state}
        : {}),
      ...(input.startDateTime!==undefined
        ? {startDateTime:input.startDateTime}
        : {}),
      ...(input.endDateTime!==undefined
        ? {endDateTime:input.endDateTime}
        : {}),
      ...(input.portfolioId!==undefined
        ? {portfolioId:input.portfolioId}
        : {})
    };

    const mismatches=deepSubsetMismatches(
      readBack,
      expected,
      '$.campaign'
    );

    if(input.budgetValue!==undefined){
      const budgets=Array.isArray(readBack.budgets)
        ? readBack.budgets as Array<Record<string,unknown>>
        : [];
      const first=budgets[0]??{};
      const budgetValue=
        (
          (
            first.budgetValue as Record<string,unknown>|undefined
          )?.monetaryBudgetValue as
            Record<string,unknown>|undefined
        )?.monetaryBudget as
          Record<string,unknown>|undefined;

      mismatches.push(
        ...deepSubsetMismatches(
          budgetValue?.value,
          input.budgetValue,
          '$.campaign.budgets[0].budgetValue.monetaryBudgetValue.monetaryBudget.value'
        )
      );
    }

    return {
      result,
      ...verificationEvidence(
        readBack,
        mismatches
      )
    };
  }

  listAdGroups(
    profileId:string,
    input:{
      adGroupIds?:string[];
      campaignIds?:string[];
      states?:State[];
      names?:string[];
      nameMatchType?:'BROAD_MATCH'|'EXACT_MATCH';
      maxResults?:number;
      nextToken?:string;
    }={}
  ) {
    return this.request<{
      adGroups?:Record<string,unknown>[];
      nextToken?:string;
    }>(
      OPS.queryAdGroups,
      profileId,
      {
        adProductFilter,
        ...(input.adGroupIds?.length
          ? {adGroupIdFilter:{include:input.adGroupIds}}
          : {}),
        ...(input.campaignIds?.length
          ? {campaignIdFilter:{include:input.campaignIds}}
          : {}),
        ...(input.states?.length
          ? {stateFilter:{include:input.states}}
          : {}),
        ...(input.names?.length
          ? {
              nameFilter:{
                include:input.names,
                queryTermMatchType:
                  input.nameMatchType??'EXACT_MATCH'
              }
            }
          : {}),
        maxResults:input.maxResults??100,
        nextToken:input.nextToken
      }
    );
  }

  async getAdGroup(
    profileId:string,
    adGroupId:string
  ):Promise<Record<string,unknown>> {
    const result=await this.listAdGroups(
      profileId,
      {
        adGroupIds:[adGroupId],
        maxResults:10
      }
    );
    return only(
      result.adGroups??[],
      'Sponsored Brands ad group'
    );
  }

  async updateAdGroup(
    profileId:string,
    input:{
      adGroupId:string;
      name?:string;
      state?:UpdateState;
      approved?:boolean;
    }
  ) {
    assertExecutionAllowed({
      risk:'high-risk-write',
      approved:input.approved
    });

    const body={
      adGroups:[{
        adGroupId:input.adGroupId,
        ...(input.name!==undefined
          ? {name:input.name}
          : {}),
        ...(input.state!==undefined
          ? {state:input.state}
          : {})
      }]
    };

    const result=await this.request<MultiStatus>(
      OPS.updateAdGroups,
      profileId,
      body
    );
    assertNoErrors(
      result,
      'Sponsored Brands ad-group update'
    );

    const readBack=await this.getAdGroup(
      profileId,
      input.adGroupId
    );

    return {
      result,
      ...verificationEvidence(
        readBack,
        deepSubsetMismatches(
          readBack,
          {
            adGroupId:input.adGroupId,
            ...(input.name!==undefined
              ? {name:input.name}
              : {}),
            ...(input.state!==undefined
              ? {state:input.state}
              : {})
          },
          '$.adGroup'
        )
      )
    };
  }

  listAds(
    profileId:string,
    input:{
      adIds?:string[];
      adGroupIds?:string[];
      campaignIds?:string[];
      states?:State[];
      names?:string[];
      nameMatchType?:'BROAD_MATCH'|'EXACT_MATCH';
      maxResults?:number;
      nextToken?:string;
    }={}
  ) {
    return this.request<{
      ads?:Record<string,unknown>[];
      nextToken?:string;
    }>(
      OPS.queryAds,
      profileId,
      {
        adProductFilter,
        ...(input.adIds?.length
          ? {adIdFilter:{include:input.adIds}}
          : {}),
        ...(input.adGroupIds?.length
          ? {adGroupIdFilter:{include:input.adGroupIds}}
          : {}),
        ...(input.campaignIds?.length
          ? {campaignIdFilter:{include:input.campaignIds}}
          : {}),
        ...(input.states?.length
          ? {stateFilter:{include:input.states}}
          : {}),
        ...(input.names?.length
          ? {
              nameFilter:{
                include:input.names,
                queryTermMatchType:
                  input.nameMatchType??'EXACT_MATCH'
              }
            }
          : {}),
        maxResults:input.maxResults??100,
        nextToken:input.nextToken
      }
    );
  }

  async getAd(
    profileId:string,
    adId:string
  ):Promise<Record<string,unknown>> {
    const result=await this.listAds(
      profileId,
      {
        adIds:[adId],
        maxResults:10
      }
    );
    return only(
      result.ads??[],
      'Sponsored Brands ad'
    );
  }

  async updateAd(
    profileId:string,
    input:{
      adId:string;
      name?:string;
      state?:UpdateState;
      approved?:boolean;
    }
  ) {
    assertExecutionAllowed({
      risk:'high-risk-write',
      approved:input.approved
    });

    const result=await this.request<MultiStatus>(
      OPS.updateAds,
      profileId,
      {
        ads:[{
          adId:input.adId,
          ...(input.name!==undefined
            ? {name:input.name}
            : {}),
          ...(input.state!==undefined
            ? {state:input.state}
            : {})
        }]
      }
    );
    assertNoErrors(
      result,
      'Sponsored Brands ad update'
    );

    const readBack=await this.getAd(
      profileId,
      input.adId
    );

    return {
      result,
      ...verificationEvidence(
        readBack,
        deepSubsetMismatches(
          readBack,
          {
            adId:input.adId,
            ...(input.name!==undefined
              ? {name:input.name}
              : {}),
            ...(input.state!==undefined
              ? {state:input.state}
              : {})
          },
          '$.ad'
        )
      )
    };
  }

  listTargets(
    profileId:string,
    input:{
      targetIds?:string[];
      adGroupIds?:string[];
      campaignIds?:string[];
      states?:State[];
      targetTypes?:Array<
        'KEYWORD'|'PRODUCT'|'PRODUCT_CATEGORY'|'THEME'
      >;
      matchTypes?:Array<
        |'BROAD'
        |'EXACT'
        |'PHRASE'
        |'PRODUCT_EXACT'
        |'KEYWORDS_RELATED_TO_YOUR_BRAND'
        |'KEYWORDS_RELATED_TO_YOUR_LANDING_PAGES'
      >;
      negative?:boolean;
      maxResults?:number;
      nextToken?:string;
    }={}
  ) {
    return this.request<{
      targets?:Record<string,unknown>[];
      nextToken?:string;
    }>(
      OPS.queryTargets,
      profileId,
      {
        adProductFilter,
        ...(input.targetIds?.length
          ? {targetIdFilter:{include:input.targetIds}}
          : {}),
        ...(input.adGroupIds?.length
          ? {adGroupIdFilter:{include:input.adGroupIds}}
          : {}),
        ...(input.campaignIds?.length
          ? {campaignIdFilter:{include:input.campaignIds}}
          : {}),
        ...(input.states?.length
          ? {stateFilter:{include:input.states}}
          : {}),
        ...(input.targetTypes?.length
          ? {targetTypeFilter:{include:input.targetTypes}}
          : {}),
        ...(input.matchTypes?.length
          ? {matchTypeFilter:{include:input.matchTypes}}
          : {}),
        ...(input.negative!==undefined
          ? {negativeFilter:{include:[input.negative]}}
          : {}),
        maxResults:input.maxResults??100,
        nextToken:input.nextToken
      }
    );
  }

  async getTarget(
    profileId:string,
    targetId:string
  ):Promise<Record<string,unknown>> {
    const result=await this.listTargets(
      profileId,
      {
        targetIds:[targetId],
        maxResults:10
      }
    );
    return only(
      result.targets??[],
      'Sponsored Brands target'
    );
  }

  async updateTarget(
    profileId:string,
    input:{
      targetId:string;
      state?:UpdateState;
      bid?:number;
      approved?:boolean;
    }
  ) {
    assertExecutionAllowed({
      risk:'high-risk-write',
      approved:input.approved
    });

    const result=await this.request<MultiStatus>(
      OPS.updateTargets,
      profileId,
      {
        targets:[{
          targetId:input.targetId,
          ...(input.state!==undefined
            ? {state:input.state}
            : {}),
          ...(input.bid!==undefined
            ? {bid:{bid:input.bid}}
            : {})
        }]
      }
    );
    assertNoErrors(
      result,
      'Sponsored Brands target update'
    );

    const readBack=await this.getTarget(
      profileId,
      input.targetId
    );

    const mismatches=deepSubsetMismatches(
      readBack,
      {
        targetId:input.targetId,
        ...(input.state!==undefined
          ? {state:input.state}
          : {})
      },
      '$.target'
    );

    if(input.bid!==undefined){
      const bid=
        readBack.bid&&typeof readBack.bid==='object'
          ? readBack.bid as Record<string,unknown>
          : {};
      mismatches.push(
        ...deepSubsetMismatches(
          bid.bid,
          input.bid,
          '$.target.bid.bid'
        )
      );
    }

    return {
      result,
      ...verificationEvidence(
        readBack,
        mismatches
      )
    };
  }
}
