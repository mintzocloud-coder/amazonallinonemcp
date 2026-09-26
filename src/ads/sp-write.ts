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

const OPS={
  campaigns:writeOp('updateCampaign.v2','PUT','/v2/sp/campaigns'),
  adGroups:writeOp('updateAdGroup.v2','PUT','/v2/sp/adGroups'),
  keywords:writeOp('updateKeyword.v2','PUT','/v2/sp/keywords'),
  createKeyword:writeOp('createKeyword.v2','POST','/v2/sp/keywords')
} as const;

function first<T>(value:T|T[]):T {
  return Array.isArray(value) ? value[0] : value;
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
    const body={
      campaignId:input.campaignId,
      ...(input.name!==undefined?{name:input.name}:{}),
      ...(input.state!==undefined?{state:input.state}:{}),
      ...(input.dailyBudget!==undefined?{dailyBudget:input.dailyBudget}:{})
    };
    const result=first(await this.client.request<Record<string,unknown>|Record<string,unknown>[]>(
      OPS.campaigns,
      profileId,
      {body:[body]}
    ));
    const readBack=await this.read.getCampaign(profileId,input.campaignId) as Record<string,unknown>;
    assertFields(readBack,{
      name:input.name,
      state:input.state,
      dailyBudget:input.dailyBudget
    },'Sponsored Products campaign');
    return {result,verified:true,readBack};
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
    const result=first(await this.client.request<Record<string,unknown>|Record<string,unknown>[]>(
      OPS.adGroups,
      profileId,
      {body:[body]}
    ));
    const readBack=await this.read.getAdGroup(profileId,input.adGroupId) as Record<string,unknown>;
    assertFields(readBack,{
      name:input.name,
      state:input.state,
      defaultBid:input.defaultBid
    },'Sponsored Products ad group');
    return {result,verified:true,readBack};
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
    const result=first(await this.client.request<Record<string,unknown>|Record<string,unknown>[]>(
      OPS.keywords,
      profileId,
      {body:[body]}
    ));
    const readBack=await this.read.getKeyword(profileId,input.keywordId) as Record<string,unknown>;
    assertFields(readBack,{
      state:input.state,
      bid:input.bid
    },'Sponsored Products keyword');
    return {result,verified:true,readBack};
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
    const body={
      campaignId:input.campaignId,
      adGroupId:input.adGroupId,
      keywordText:input.keywordText,
      matchType:input.matchType,
      state:input.state??'ENABLED',
      ...(input.bid!==undefined?{bid:input.bid}:{})
    };
    const result=first(await this.client.request<Record<string,unknown>|Record<string,unknown>[]>(
      OPS.createKeyword,
      profileId,
      {body:[body]}
    ));
    const keywordId=result.keywordId;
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
    return {result,verified:true,readBack};
  }
}
