import { assertExecutionAllowed } from '../core/policy.js';
import type { AdsClient, AdsOperation } from './client.js';
import { SponsoredProductsReadService } from './sp-read.js';

function writeOp(
  id:string,
  method:'POST'|'PUT',
  path:string
):AdsOperation {
  return {
    id:`ads.sp.${id}`,
    method,
    path,
    risk:'high-risk-write',
    defaultRatePerSecond:1,
    defaultBurst:5
  };
}

export const OPS= {
  // SP v3 update/create endpoints (migrated 2026-09-28 from deprecated v2).
  // Official SP v3: updates are PUT /sp/{resource} with an array body;
  // keyword create is POST /sp/keywords with a {keywords:[...]} wrapper.
  // Verified against the official Amazon Ads Postman collection and the
  // unified-sp-migration guide (amzn/ads-advanced-tools-docs).
  campaigns:writeOp('updateCampaign.v3','PUT','/sp/campaigns'),
  adGroups:writeOp('updateAdGroup.v3','PUT','/sp/adGroups'),
  keywords:writeOp('updateKeyword.v3','PUT','/sp/keywords'),
  createKeyword:writeOp('createKeyword.v3','POST','/sp/keywords'),
  // SP v3 create/delete/archive endpoints (verified against the official contract).
  createCampaignsV3:writeOp('createCampaign.v3','POST','/sp/campaigns'),
  deleteCampaignsV3:writeOp('deleteCampaign.v3','POST','/sp/campaigns/delete'),
  createAdGroupsV3:writeOp('createAdGroup.v3','POST','/sp/adGroups'),
  deleteAdGroupsV3:writeOp('deleteAdGroup.v3','POST','/sp/adGroups/delete'),
  createProductAdsV3:writeOp('createProductAd.v3','POST','/sp/productAds'),
  updateProductAdsV3:writeOp('updateProductAd.v3','PUT','/sp/productAds'),
  deleteProductAdsV3:writeOp('deleteProductAd.v3','POST','/sp/productAds/delete')
} as const;

function first<T>(value:T|T[]):T {
  return Array.isArray(value) ? value[0] : value;
}

/**
 * Check an SP v3 bulk-write response for per-item errors.
 * Official v3 shape: {<resource>:{success:[...],error:[...]}}.
 * Throws if any item errors are present.
 */
function assertV3NoItemErrors(response:unknown, wrapper:string, opName:string):void {
  const bucket=(response as Record<string,unknown>|null|undefined)?.[wrapper] as
    | { error?: Array<Record<string,unknown>> }
    | undefined;
  const errors=bucket?.error;
  if(Array.isArray(errors)&&errors.length>0){
    throw new Error(
      `${opName}: SP v3 returned ${errors.length} item error(s): ${JSON.stringify(errors)}`
    );
  }
}

function assertFields(
  readBack:Record<string,unknown>,
  expected:Record<string,unknown>,
  label:string
):void {
  for(const [key,value] of Object.entries(expected)){
    if(value === undefined) continue;
    if(readBack[key] !== value){
      throw new Error(
        `${label} verification failed for ${key}: expected ${JSON.stringify(value)}, got ${JSON.stringify(readBack[key])}`
      );
    }
  }
}

export class SponsoredProductsWriteService {
  private readonly read:SponsoredProductsReadService;

  constructor(private readonly client:AdsClient) {
    this.read=new SponsoredProductsReadService(client);
  }

  async updateCampaign(
    profileId:string,
    input:{
      campaignId:string|number;
      name?:string;
      state?:'ENABLED'|'PAUSED'|'ARCHIVED';
      dailyBudget?:number;
      approved?:boolean;
    }
  ) {
    assertExecutionAllowed({risk:'high-risk-write',approved:input.approved});
    // Official SP v3 PUT /sp/campaigns: budget is an object
    // {budgetType:'DAILY', budget} — the v2 flat dailyBudget does not exist in v3.
    const body={
      campaignId:input.campaignId,
      ...(input.name!==undefined?{name:input.name}:{}),
      ...(input.state!==undefined?{state:input.state}:{}),
      ...(input.dailyBudget!==undefined?{budget:{budgetType:'DAILY',budget:input.dailyBudget}}:{})
    };
    const response=await this.client.request<Record<string,unknown>>(
      OPS.campaigns,
      profileId,
      {body:[body]}
    );
    assertV3NoItemErrors(response,'campaigns','updateCampaign');
    const readBack=await this.read.getCampaign(profileId,input.campaignId) as Record<string,unknown>;
    assertFields(readBack,{
      name:input.name,
      state:input.state
    },'Sponsored Products campaign');
    if(input.dailyBudget!==undefined){
      const budget=readBack.budget as {budget?:number}|undefined;
      if(budget?.budget!==input.dailyBudget){
        throw new Error(
          `Sponsored Products campaign verification failed for budget: expected ${input.dailyBudget}, got ${JSON.stringify(budget)}`
        );
      }
    }
    return {result:response,verified:true,readBack};
  }

  async updateAdGroup(
    profileId:string,
    input:{
      adGroupId:string|number;
      name?:string;
      state?:'ENABLED'|'PAUSED'|'ARCHIVED';
      defaultBid?:number;
      approved?:boolean;
    }
  ) {
    assertExecutionAllowed({risk:'high-risk-write',approved:input.approved});
    const body={
      adGroupId:input.adGroupId,
      ...(input.name!==undefined?{name:input.name}:{}),
      ...(input.state!==undefined?{state:input.state}:{}),
      ...(input.defaultBid!==undefined?{defaultBid:input.defaultBid}:{})
    };
    const response=await this.client.request<Record<string,unknown>>(
      OPS.adGroups,
      profileId,
      {body:[body]}
    );
    assertV3NoItemErrors(response,'adGroups','updateAdGroup');
    const readBack=await this.read.getAdGroup(profileId,input.adGroupId) as Record<string,unknown>;
    assertFields(readBack,{
      name:input.name,
      state:input.state,
      defaultBid:input.defaultBid
    },'Sponsored Products ad group');
    return {result:response,verified:true,readBack};
  }

  async updateKeyword(
    profileId:string,
    input:{
      keywordId:string|number;
      state?:'ENABLED'|'PAUSED'|'ARCHIVED';
      bid?:number;
      approved?:boolean;
    }
  ) {
    assertExecutionAllowed({risk:'high-risk-write',approved:input.approved});
    const body={
      keywordId:input.keywordId,
      ...(input.state!==undefined?{state:input.state}:{}),
      ...(input.bid!==undefined?{bid:input.bid}:{})
    };
    const response=await this.client.request<Record<string,unknown>>(
      OPS.keywords,
      profileId,
      {body:[body]}
    );
    assertV3NoItemErrors(response,'keywords','updateKeyword');
    const readBack=await this.read.getKeyword(profileId,input.keywordId) as Record<string,unknown>;
    assertFields(readBack,{
      state:input.state,
      bid:input.bid
    },'Sponsored Products keyword');
    return {result:response,verified:true,readBack};
  }

  async createKeyword(
    profileId:string,
    input:{
      campaignId:string|number;
      adGroupId:string|number;
      keywordText:string;
      matchType:'EXACT'|'PHRASE'|'BROAD';
      bid?:number;
      state?:'ENABLED'|'PAUSED';
      approved?:boolean;
    }
  ) {
    assertExecutionAllowed({risk:'high-risk-write',approved:input.approved});
    // Official SP v3 POST /sp/keywords: body is wrapped as {keywords:[...]}.
    const body={
      campaignId:input.campaignId,
      adGroupId:input.adGroupId,
      keywordText:input.keywordText,
      matchType:input.matchType,
      state:input.state??'ENABLED',
      ...(input.bid!==undefined?{bid:input.bid}:{})
    };
    const response=await this.client.request<Record<string,unknown>>(
      OPS.createKeyword,
      profileId,
      {body:{keywords:[body]}}
    );
    assertV3NoItemErrors(response,'keywords','createKeyword');
    const bucket=(response.keywords as {success?:Array<Record<string,unknown>>}|undefined);
    const keywordId=bucket?.success?.[0]?.keywordId;
    if(typeof keywordId!=='string'&&typeof keywordId!=='number'){
      throw new Error('Sponsored Products keyword creation returned no keywordId');
    }
    const readBack=await this.read.getKeyword(profileId,keywordId) as Record<string,unknown>;
    assertFields(readBack,{
      campaignId:input.campaignId,
      adGroupId:input.adGroupId,
      keywordText:input.keywordText,
      matchType:input.matchType,
      state:input.state??'ENABLED',
      bid:input.bid
    },'Sponsored Products keyword');
    return {result:response,verified:true,readBack};
  }

  // ---- SP v3 writes (unversioned /sp/ paths) ----

  async createCampaignV3(
    profileId:string,
    input:{
      name:string;
      targetingType:'MANUAL'|'AUTO';
      state?:'ENABLED'|'PAUSED';
      budget:{budgetType:'DAILY';budget:number};
      startDate?:string;
      endDate?:string;
      portfolioId?:string|number;
      approved?:boolean;
    }
  ) {
    assertExecutionAllowed({risk:'high-risk-write',approved:input.approved});
    // Official SP v3 POST /sp/campaigns create shape: budget is a required
    // object {budgetType:'DAILY', budget} (the legacy v2 flat dailyBudget does
    // not exist on this endpoint).
    const body={
      name:input.name,
      targetingType:input.targetingType,
      state:input.state??'PAUSED',
      budget:input.budget,
      ...(input.startDate!==undefined?{startDate:input.startDate}:{}),
      ...(input.endDate!==undefined?{endDate:input.endDate}:{}),
      ...(input.portfolioId!==undefined?{portfolioId:input.portfolioId}:{})
    };
    const result=first(await this.client.request<Record<string,unknown>|Record<string,unknown>[]>(
      OPS.createCampaignsV3,
      profileId,
      {body:[body]}
    ));
    const campaignId=result.campaignId;
    if(typeof campaignId!=='string'&&typeof campaignId!=='number'){
      throw new Error(
        'SP v3 campaign create returned no campaignId: '+
        JSON.stringify(result)
      );
    }
    const readBack=await this.read.getCampaign(profileId,campaignId) as Record<string,unknown>;
    assertFields(readBack,{
      name:input.name,
      state:input.state??'PAUSED',
      dailyBudget:input.budget.budget
    },'Sponsored Products campaign (v3)');
    return {result,verified:true,readBack,campaignId:String(campaignId)};
  }

  async deleteCampaignV3(
    profileId:string,
    input:{
      campaignId:string|number;
      approved?:boolean;
    }
  ) {
    // Amazon's POST /sp/campaigns/delete archives the campaign (ARCHIVED).
    assertExecutionAllowed({risk:'high-risk-write',approved:input.approved});
    const result=await this.client.request<Record<string,unknown>|Record<string,unknown>[]>(
      OPS.deleteCampaignsV3,
      profileId,
      {body:[{campaignId:input.campaignId}]}
    );
    return {result};
  }

  async createAdGroupV3(
    profileId:string,
    input:{
      campaignId:string|number;
      name:string;
      state?:'ENABLED'|'PAUSED';
      defaultBid?:number;
      approved?:boolean;
    }
  ) {
    assertExecutionAllowed({risk:'high-risk-write',approved:input.approved});
    const body={
      campaignId:input.campaignId,
      name:input.name,
      state:input.state??'PAUSED',
      ...(input.defaultBid!==undefined?{defaultBid:input.defaultBid}:{})
    };
    const result=first(await this.client.request<Record<string,unknown>|Record<string,unknown>[]>(
      OPS.createAdGroupsV3,
      profileId,
      {body:[body]}
    ));
    const adGroupId=result.adGroupId;
    if(typeof adGroupId!=='string'&&typeof adGroupId!=='number'){
      throw new Error(
        'SP v3 ad group create returned no adGroupId: '+
        JSON.stringify(result)
      );
    }
    const readBack=await this.read.getAdGroup(profileId,adGroupId) as Record<string,unknown>;
    assertFields(readBack,{
      campaignId:input.campaignId,
      name:input.name,
      state:input.state??'PAUSED',
      defaultBid:input.defaultBid
    },'Sponsored Products ad group (v3)');
    return {result,verified:true,readBack,adGroupId:String(adGroupId)};
  }

  async deleteAdGroupV3(
    profileId:string,
    input:{
      adGroupId:string|number;
      approved?:boolean;
    }
  ) {
    // Amazon's POST /sp/adGroups/delete archives the ad group (ARCHIVED).
    assertExecutionAllowed({risk:'high-risk-write',approved:input.approved});
    const result=await this.client.request<Record<string,unknown>|Record<string,unknown>[]>(
      OPS.deleteAdGroupsV3,
      profileId,
      {body:[{adGroupId:input.adGroupId}]}
    );
    return {result};
  }

  async createProductAdV3(
    profileId:string,
    input:{
      campaignId:string|number;
      adGroupId:string|number;
      asin:string;
      sku?:string;
      state?:'ENABLED'|'PAUSED';
      approved?:boolean;
    }
  ) {
    assertExecutionAllowed({risk:'high-risk-write',approved:input.approved});
    const body={
      campaignId:input.campaignId,
      adGroupId:input.adGroupId,
      asin:input.asin,
      state:input.state??'PAUSED',
      ...(input.sku!==undefined?{sku:input.sku}:{})
    };
    const result=first(await this.client.request<Record<string,unknown>|Record<string,unknown>[]>(
      OPS.createProductAdsV3,
      profileId,
      {body:[body]}
    ));
    const adId=result.adId;
    if(typeof adId!=='string'&&typeof adId!=='number'){
      throw new Error(
        'SP v3 product ad create returned no adId: '+
        JSON.stringify(result)
      );
    }
    const readBack=await this.read.getProductAd(profileId,adId) as Record<string,unknown>;
    assertFields(readBack,{
      campaignId:input.campaignId,
      adGroupId:input.adGroupId,
      asin:input.asin,
      state:input.state??'PAUSED'
    },'Sponsored Products product ad (v3)');
    return {result,verified:true,readBack,adId:String(adId)};
  }

  async updateProductAdV3(
    profileId:string,
    input:{
      adId:string|number;
      campaignId?:string|number;
      adGroupId?:string|number;
      state?:'ENABLED'|'PAUSED'|'ARCHIVED';
      approved?:boolean;
    }
  ) {
    assertExecutionAllowed({risk:'high-risk-write',approved:input.approved});
    const body={
      adId:input.adId,
      ...(input.campaignId!==undefined?{campaignId:input.campaignId}:{}),
      ...(input.adGroupId!==undefined?{adGroupId:input.adGroupId}:{}),
      ...(input.state!==undefined?{state:input.state}:{})
    };
    const result=first(await this.client.request<Record<string,unknown>|Record<string,unknown>[]>(
      OPS.updateProductAdsV3,
      profileId,
      {body:[body]}
    ));
    const readBack=await this.read.getProductAd(profileId,input.adId) as Record<string,unknown>;
    assertFields(readBack,{
      state:input.state
    },'Sponsored Products product ad (v3)');
    return {result,verified:true,readBack};
  }

  async deleteProductAdV3(
    profileId:string,
    input:{
      adId:string|number;
      approved?:boolean;
    }
  ) {
    // Amazon's POST /sp/productAds/delete archives the product ad (ARCHIVED).
    assertExecutionAllowed({risk:'high-risk-write',approved:input.approved});
    const result=await this.client.request<Record<string,unknown>|Record<string,unknown>[]>(
      OPS.deleteProductAdsV3,
      profileId,
      {body:[{adId:input.adId}]}
    );
    return {result};
  }
}
