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

export const OPS= {
  createCampaigns:op(
    'createCampaigns',
    '/adsApi/v1/create/campaigns',
    'high-risk-write'
  ),
  queryCampaigns:op(
    'queryCampaigns',
    '/adsApi/v1/query/campaigns'
  ),
  updateCampaigns:op(
    'updateCampaigns',
    '/adsApi/v1/update/campaigns',
    'high-risk-write'
  ),
  deleteCampaigns:op(
    'deleteCampaigns',
    '/adsApi/v1/delete/campaigns',
    'high-risk-write'
  ),
  createAdGroups:op(
    'createAdGroups',
    '/adsApi/v1/create/adGroups',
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
  deleteAdGroups:op(
    'deleteAdGroups',
    '/adsApi/v1/delete/adGroups',
    'high-risk-write'
  ),
  createAds:op(
    'createAds',
    '/adsApi/v1/create/ads',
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
  deleteAds:op(
    'deleteAds',
    '/adsApi/v1/delete/ads',
    'high-risk-write'
  ),
  createTargets:op(
    'createTargets',
    '/adsApi/v1/create/targets',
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
  ),
  deleteTargets:op(
    'deleteTargets',
    '/adsApi/v1/delete/targets',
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

function createdResource(
  response:MultiStatus,
  field:'campaign'|'adGroup'|'ad'|'target',
  label:string
):Record<string,unknown> {
  assertNoErrors(response,label);

  const success=response.success??[];
  if(success.length!==1){
    throw new Error(
      label+
      ' expected exactly one success result, got '+
      success.length
    );
  }

  const item=success[0];
  if(!item||typeof item!=='object'){
    throw new Error(label+' success result is malformed');
  }

  const resource=
    (item as Record<string,unknown>)[field];

  if(
    !resource ||
    typeof resource!=='object' ||
    Array.isArray(resource)
  ){
    throw new Error(
      label+
      ' success result did not contain '+field
    );
  }

  return resource as Record<string,unknown>;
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

  private deletedVerification(
    label:string,
    result:MultiStatus,
    resources:Record<string,unknown>[]
  ) {
    assertNoErrors(result,label);

    const mismatches:string[]=[];

    if(resources.length>1){
      mismatches.push(
        label+
        ' read-back returned '+resources.length+
        ' resources for one deleted ID'
      );
    }

    if(
      resources.length===1 &&
      resources[0]?.state!=='ARCHIVED'
    ){
      mismatches.push(
        label+
        ' remains queryable with non-terminal state '+
        JSON.stringify(resources[0]?.state)
      );
    }

    return {
      result,
      ...verificationEvidence(
        {resources},
        mismatches
      )
    };
  }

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


  async createCampaign(
    profileId:string,
    input:{
      name:string;
      state?:UpdateState;
      costType:'CPC'|'CPM'|'FIXED_PRICE'|'VCPM';
      startDateTime:string;
      endDateTime?:string;
      brandId?:string;
      portfolioId?:string;
      budgetValue:number;
      budgetRecurrence?:'DAILY'|'LIFETIME';
      kpi?:'CLICKS'|'TOP_OF_SEARCH_IMPRESSION_SHARE';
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

    const optimizations:Record<string,unknown>={};

    if(input.kpi!==undefined){
      optimizations.goalSettings={
        kpi:input.kpi
      };
    }

    if(
      input.bidStrategy!==undefined ||
      input.placementBidAdjustments!==undefined
    ){
      optimizations.bidSettings={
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
      };
    }

    const campaign={
      adProduct:'SPONSORED_BRANDS',
      marketplaceScope:'SINGLE_MARKETPLACE',
      name:input.name,
      state:input.state??'PAUSED',
      costType:input.costType,
      startDateTime:input.startDateTime,
      ...(input.endDateTime!==undefined
        ? {endDateTime:input.endDateTime}
        : {}),
      ...(input.brandId!==undefined
        ? {brandId:input.brandId}
        : {}),
      ...(input.portfolioId!==undefined
        ? {portfolioId:input.portfolioId}
        : {}),
      budgets:[{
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
      }],
      ...(Object.keys(optimizations).length
        ? {optimizations}
        : {})
    };

    const result=await this.request<MultiStatus>(
      OPS.createCampaigns,
      profileId,
      {campaigns:[campaign]}
    );

    const created=createdResource(
      result,
      'campaign',
      'Sponsored Brands campaign create'
    );
    const campaignId=created.campaignId;

    if(typeof campaignId!=='string'||!campaignId){
      throw new Error(
        'Sponsored Brands campaign create returned no campaignId'
      );
    }

    const readBack=await this.getCampaign(
      profileId,
      campaignId
    );

    const mismatches=deepSubsetMismatches(
      readBack,
      {
        campaignId,
        adProduct:'SPONSORED_BRANDS',
        marketplaceScope:'SINGLE_MARKETPLACE',
        name:input.name,
        state:input.state??'PAUSED',
        costType:input.costType,
        startDateTime:input.startDateTime,
        ...(input.endDateTime!==undefined
          ? {endDateTime:input.endDateTime}
          : {}),
        ...(input.brandId!==undefined
          ? {brandId:input.brandId}
          : {}),
        ...(input.portfolioId!==undefined
          ? {portfolioId:input.portfolioId}
          : {})
      },
      '$.campaign'
    );

    const budgets=Array.isArray(readBack.budgets)
      ? readBack.budgets as Array<Record<string,unknown>>
      : [];
    const firstBudget=budgets[0]??{};
    const budgetValue=
      (
        (
          firstBudget.budgetValue as
            Record<string,unknown>|undefined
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

    return {
      result,
      ...verificationEvidence(
        readBack,
        mismatches
      )
    };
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


  async createAdGroup(
    profileId:string,
    input:{
      campaignId:string;
      name:string;
      state?:UpdateState;
      approved?:boolean;
    }
  ) {
    assertExecutionAllowed({
      risk:'high-risk-write',
      approved:input.approved
    });

    const result=await this.request<MultiStatus>(
      OPS.createAdGroups,
      profileId,
      {
        adGroups:[{
          adProduct:'SPONSORED_BRANDS',
          campaignId:input.campaignId,
          name:input.name,
          state:input.state??'PAUSED'
        }]
      }
    );

    const created=createdResource(
      result,
      'adGroup',
      'Sponsored Brands ad-group create'
    );
    const adGroupId=created.adGroupId;

    if(typeof adGroupId!=='string'||!adGroupId){
      throw new Error(
        'Sponsored Brands ad-group create returned no adGroupId'
      );
    }

    const readBack=await this.getAdGroup(
      profileId,
      adGroupId
    );

    return {
      result,
      ...verificationEvidence(
        readBack,
        deepSubsetMismatches(
          readBack,
          {
            adGroupId,
            adProduct:'SPONSORED_BRANDS',
            campaignId:input.campaignId,
            name:input.name,
            state:input.state??'PAUSED'
          },
          '$.adGroup'
        )
      )
    };
  }


  async deleteCampaign(
    profileId:string,
    campaignId:string,
    approved=false
  ) {
    assertExecutionAllowed({
      risk:'high-risk-write',
      approved
    });

    const result=await this.request<MultiStatus>(
      OPS.deleteCampaigns,
      profileId,
      {campaignIds:[campaignId]}
    );

    const readBack=await this.listCampaigns(
      profileId,
      {
        campaignIds:[campaignId],
        maxResults:10
      }
    );

    return this.deletedVerification(
      'Sponsored Brands campaign delete',
      result,
      readBack.campaigns??[]
    );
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


  async createAd(
    profileId:string,
    input:{
      adGroupId:string;
      name:string;
      state?:UpdateState;
      creative:
        | {
            format:'AUTO_COLLECTION';
            brand:string;
            brandLogo?:{
              assetId:string;
              assetVersion:string;
              formatProperties?:Array<{
                top?:number;
                left?:number;
                width?:number;
                height?:number;
              }>;
            };
            productExclusions?:string[];
          }
        | {
            format:'MANUAL_COLLECTION';
            brand:string;
            brandLogo?:{
              assetId:string;
              assetVersion:string;
              formatProperties?:Array<{
                top?:number;
                left?:number;
                width?:number;
                height?:number;
              }>;
            };
            productIds:string[];
            title?:string;
            landingPageType:'ASIN_LIST'|'STORE';
            landingPageUrl?:string;
          }
        | {
            format:'PRODUCT_COLLECTION';
            brand:string;
            brandLogos:Array<{
              assetId:string;
              assetVersion:string;
              formatProperties?:Array<{
                top?:number;
                left?:number;
                width?:number;
                height?:number;
              }>;
            }>;
            customImages:Array<{
              assetId:string;
              assetVersion:string;
              formatProperties?:Array<{
                top?:number;
                left?:number;
                width?:number;
                height?:number;
              }>;
            }>;
            headline:string;
            productIds?:string[];
            landingPageType:'ASIN_LIST'|'CUSTOM_URL'|'STORE';
            landingPageUrl?:string;
            landingPageAsins?:string[];
            enableCreativeAutoTranslation?:boolean;
          }
        | {
            format:'VIDEO';
            video:{
              assetId:string;
              assetVersion:string;
            };
            brand?:string;
            brandLogo?:{
              assetId:string;
              assetVersion:string;
              formatProperties?:Array<{
                top?:number;
                left?:number;
                width?:number;
                height?:number;
              }>;
            };
            headline?:string;
            productIds?:string[];
            landingPageType?:'DETAIL_PAGE'|'STORE';
            landingPageUrl?:string;
            enableCreativeAutoTranslation?:boolean;
          }
        | {
            format:'STORE_SPOTLIGHT';
            brand:string;
            brandLogo:{
              assetId:string;
              assetVersion:string;
              formatProperties?:Array<{
                top?:number;
                left?:number;
                width?:number;
                height?:number;
              }>;
            };
            headline:string;
            landingPageUrl:string;
            cards:Array<{
              headline:string;
              landingPageUrl:string;
              productId:string;
            }>;
            enableCreativeAutoTranslation?:boolean;
          }
        | {
            format:'BRAND_GALLERY';
            brand:string;
            brandLogo:{
              assetId:string;
              assetVersion:string;
              formatProperties?:Array<{
                top?:number;
                left?:number;
                width?:number;
                height?:number;
              }>;
            };
            customImage:{
              assetId:string;
              assetVersion:string;
              formatProperties?:Array<{
                top?:number;
                left?:number;
                width?:number;
                height?:number;
              }>;
            };
            headline:string;
            landingPageUrl:string;
            cards:Array<{
              headline:string;
              landingPageUrl:string;
              customImage:{
                assetId:string;
                assetVersion:string;
                formatProperties?:Array<{
                  top?:number;
                  left?:number;
                  width?:number;
                  height?:number;
                }>;
              };
            }>;
            enableCreativeAutoTranslation?:boolean;
          };
      approved?:boolean;
    }
  ) {
    assertExecutionAllowed({
      risk:'high-risk-write',
      approved:input.approved
    });

    const advertisedProducts=(ids:string[]) =>
      ids.map(productId=>({
        productId,
        productIdType:'ASIN'
      }));

    const creative=input.creative;
    let componentCreative:Record<string,unknown>;

    switch(creative.format){
      case 'AUTO_COLLECTION':
        componentCreative={
          autoCollectionSettings:{
            sharedSettings:{
              brand:creative.brand,
              ...(creative.brandLogo
                ? {brandLogos:creative.brandLogo}
                : {})
            },
            ...(creative.productExclusions
              ? {
                  productExclusions:
                    advertisedProducts(
                      creative.productExclusions
                    )
                }
              : {})
          }
        };
        break;

      case 'MANUAL_COLLECTION':
        componentCreative={
          manualCollectionSettings:{
            sharedSettings:{
              brand:creative.brand,
              ...(creative.brandLogo
                ? {brandLogos:creative.brandLogo}
                : {})
            },
            productInclusions:
              advertisedProducts(
                creative.productIds
              ),
            landingPage:{
              landingPageType:
                creative.landingPageType,
              ...(creative.landingPageUrl
                ? {
                    landingPageUrl:
                      creative.landingPageUrl
                  }
                : {})
            },
            ...(creative.title!==undefined
              ? {title:creative.title}
              : {})
          }
        };
        break;

      case 'PRODUCT_COLLECTION':
        componentCreative={
          productCollectionSettings:{
            brand:creative.brand,
            brandLogos:creative.brandLogos,
            customImages:creative.customImages,
            headlines:[creative.headline],
            landingPage:{
              landingPageType:
                creative.landingPageType,
              ...(creative.landingPageUrl
                ? {
                    landingPageUrl:
                      creative.landingPageUrl
                  }
                : {}),
              ...(creative.landingPageAsins
                ? {
                    landingPageAsins:{
                      asins:
                        creative.landingPageAsins
                    }
                  }
                : {})
            },
            ...(creative.productIds
              ? {
                  products:
                    advertisedProducts(
                      creative.productIds
                    )
                }
              : {}),
            ...(creative.enableCreativeAutoTranslation!==undefined
              ? {
                  enableCreativeAutoTranslation:
                    creative.enableCreativeAutoTranslation
                }
              : {})
          }
        };
        break;

      case 'VIDEO':
        componentCreative={
          productVideoSettings:{
            videos:[creative.video],
            ...(creative.brand!==undefined
              ? {brand:creative.brand}
              : {}),
            ...(creative.brandLogo
              ? {brandLogos:[creative.brandLogo]}
              : {}),
            ...(creative.headline!==undefined
              ? {headlines:[creative.headline]}
              : {}),
            ...(creative.productIds
              ? {
                  products:
                    advertisedProducts(
                      creative.productIds
                    )
                }
              : {}),
            ...(creative.landingPageType
              ? {
                  landingPage:{
                    landingPageType:
                      creative.landingPageType,
                    ...(creative.landingPageUrl
                      ? {
                          landingPageUrl:
                            creative.landingPageUrl
                        }
                      : {})
                  }
                }
              : {}),
            ...(creative.enableCreativeAutoTranslation!==undefined
              ? {
                  enableCreativeAutoTranslation:
                    creative.enableCreativeAutoTranslation
                }
              : {})
          }
        };
        break;

      case 'STORE_SPOTLIGHT':
        componentCreative={
          storeSpotlightSettings:{
            brand:creative.brand,
            brandLogos:[creative.brandLogo],
            headlines:[creative.headline],
            landingPage:{
              landingPageType:'STORE',
              landingPageUrl:
                creative.landingPageUrl
            },
            cards:creative.cards.map(card=>({
              headline:card.headline,
              landingPage:{
                landingPageType:'STORE',
                landingPageUrl:
                  card.landingPageUrl
              },
              products:{
                productId:card.productId,
                productIdType:'ASIN'
              }
            })),
            ...(creative.enableCreativeAutoTranslation!==undefined
              ? {
                  enableCreativeAutoTranslation:
                    creative.enableCreativeAutoTranslation
                }
              : {})
          }
        };
        break;

      case 'BRAND_GALLERY':
        componentCreative={
          brandGallerySettings:{
            brand:creative.brand,
            brandLogos:[creative.brandLogo],
            customImages:[creative.customImage],
            headlines:[creative.headline],
            landingPage:{
              landingPageType:'STORE',
              landingPageUrl:
                creative.landingPageUrl
            },
            cards:creative.cards.map(card=>({
              customImage:card.customImage,
              headline:card.headline,
              landingPage:{
                landingPageType:'STORE',
                landingPageUrl:
                  card.landingPageUrl
              }
            })),
            ...(creative.enableCreativeAutoTranslation!==undefined
              ? {
                  enableCreativeAutoTranslation:
                    creative.enableCreativeAutoTranslation
                }
              : {})
          }
        };
        break;
    }

    const result=await this.request<MultiStatus>(
      OPS.createAds,
      profileId,
      {
        ads:[{
          adGroupId:input.adGroupId,
          adProduct:'SPONSORED_BRANDS',
          adType:'COMPONENT',
          name:input.name,
          state:input.state??'PAUSED',
          creative:{
            componentCreative
          }
        }]
      }
    );

    const created=createdResource(
      result,
      'ad',
      'Sponsored Brands ad create'
    );
    const adId=created.adId;

    if(typeof adId!=='string'||!adId){
      throw new Error(
        'Sponsored Brands ad create returned no adId'
      );
    }

    const readBack=await this.getAd(
      profileId,
      adId
    );

    return {
      result,
      ...verificationEvidence(
        readBack,
        deepSubsetMismatches(
          readBack,
          {
            adId,
            adGroupId:input.adGroupId,
            adProduct:'SPONSORED_BRANDS',
            adType:'COMPONENT',
            name:input.name,
            state:input.state??'PAUSED'
          },
          '$.ad'
        )
      )
    };
  }


  async deleteAdGroup(
    profileId:string,
    adGroupId:string,
    approved=false
  ) {
    assertExecutionAllowed({
      risk:'high-risk-write',
      approved
    });

    const result=await this.request<MultiStatus>(
      OPS.deleteAdGroups,
      profileId,
      {adGroupIds:[adGroupId]}
    );

    const readBack=await this.listAdGroups(
      profileId,
      {
        adGroupIds:[adGroupId],
        maxResults:10
      }
    );

    return this.deletedVerification(
      'Sponsored Brands ad-group delete',
      result,
      readBack.adGroups??[]
    );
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


  async createTarget(
    profileId:string,
    input:
      | {
          kind:'KEYWORD';
          adGroupId:string;
          keyword:string;
          matchType:'BROAD'|'EXACT'|'PHRASE';
          bid?:number;
          negative?:boolean;
          state?:UpdateState;
          approved?:boolean;
        }
      | {
          kind:'PRODUCT';
          adGroupId:string;
          productId:string;
          bid?:number;
          negative?:boolean;
          state?:UpdateState;
          approved?:boolean;
        }
      | {
          kind:'PRODUCT_CATEGORY';
          adGroupId:string;
          refinement:{
            productBrandId?:string;
            productCategoryId?:string;
            productPriceGreaterThan?:number;
            productPriceLessThan?:number;
            productRatingGreaterThan?:number;
            productRatingLessThan?:number;
          };
          bid?:number;
          negative?:boolean;
          state?:UpdateState;
          approved?:boolean;
        }
      | {
          kind:'THEME';
          adGroupId:string;
          matchType:
            |'KEYWORDS_RELATED_TO_YOUR_BRAND'
            |'KEYWORDS_RELATED_TO_YOUR_LANDING_PAGES';
          bid?:number;
          negative?:boolean;
          state?:UpdateState;
          approved?:boolean;
        }
  ) {
    assertExecutionAllowed({
      risk:'high-risk-write',
      approved:input.approved
    });

    let targetDetails:Record<string,unknown>;

    if(input.kind==='KEYWORD'){
      targetDetails={
        keywordTarget:{
          keyword:input.keyword,
          matchType:input.matchType
        }
      };
    }else if(input.kind==='PRODUCT'){
      targetDetails={
        productTarget:{
          matchType:'PRODUCT_EXACT',
          product:{
            productId:input.productId
          },
          productIdType:'ASIN'
        }
      };
    }else if(input.kind==='PRODUCT_CATEGORY'){
      targetDetails={
        productCategoryTarget:{
          productCategoryRefinement:{
            productCategoryRefinement:
              input.refinement
          }
        }
      };
    }else{
      targetDetails={
        themeTarget:{
          matchType:input.matchType
        }
      };
    }

    const target={
      adGroupId:input.adGroupId,
      adProduct:'SPONSORED_BRANDS',
      negative:input.negative??false,
      state:input.state??'PAUSED',
      targetType:input.kind,
      targetDetails,
      ...(input.bid!==undefined
        ? {bid:{bid:input.bid}}
        : {})
    };

    const result=await this.request<MultiStatus>(
      OPS.createTargets,
      profileId,
      {targets:[target]}
    );

    const created=createdResource(
      result,
      'target',
      'Sponsored Brands target create'
    );
    const targetId=created.targetId;

    if(typeof targetId!=='string'||!targetId){
      throw new Error(
        'Sponsored Brands target create returned no targetId'
      );
    }

    const readBack=await this.getTarget(
      profileId,
      targetId
    );

    const mismatches=deepSubsetMismatches(
      readBack,
      {
        targetId,
        adGroupId:input.adGroupId,
        adProduct:'SPONSORED_BRANDS',
        negative:input.negative??false,
        state:input.state??'PAUSED',
        targetType:input.kind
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


  async deleteAd(
    profileId:string,
    adId:string,
    approved=false
  ) {
    assertExecutionAllowed({
      risk:'high-risk-write',
      approved
    });

    const result=await this.request<MultiStatus>(
      OPS.deleteAds,
      profileId,
      {adIds:[adId]}
    );

    const readBack=await this.listAds(
      profileId,
      {
        adIds:[adId],
        maxResults:10
      }
    );

    return this.deletedVerification(
      'Sponsored Brands ad delete',
      result,
      readBack.ads??[]
    );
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


  async deleteTarget(
    profileId:string,
    targetId:string,
    approved=false
  ) {
    assertExecutionAllowed({
      risk:'high-risk-write',
      approved
    });

    const result=await this.request<MultiStatus>(
      OPS.deleteTargets,
      profileId,
      {targetIds:[targetId]}
    );

    const readBack=await this.listTargets(
      profileId,
      {
        targetIds:[targetId],
        maxResults:10
      }
    );

    return this.deletedVerification(
      'Sponsored Brands target delete',
      result,
      readBack.targets??[]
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
