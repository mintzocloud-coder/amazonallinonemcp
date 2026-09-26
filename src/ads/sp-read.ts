import type { AdsClient, AdsOperation } from './client.js';

function readOp(id:string,path:string):AdsOperation {
  return {
    id:`ads.sp.${id}`,
    method:'GET',
    path,
    risk:'read',
    defaultRatePerSecond:1,
    defaultBurst:5
  };
}

export const OPS= {
  campaigns:readOp('listCampaigns.v2','/v2/sp/campaigns'),
  campaign:readOp('getCampaign.v2','/v2/sp/campaigns/{id}'),
  adGroups:readOp('listAdGroups.v2','/v2/sp/adGroups'),
  adGroup:readOp('getAdGroup.v2','/v2/sp/adGroups/{id}'),
  keywords:readOp('listKeywords.v2','/v2/sp/keywords'),
  keyword:readOp('getKeyword.v2','/v2/sp/keywords/{id}'),
  targets:readOp('listTargets.v2','/v2/sp/targets'),
  target:readOp('getTarget.v2','/v2/sp/targets/{id}'),
  productAds:readOp('listProductAds.v2','/v2/sp/productAds'),
  productAd:readOp('getProductAd.v2','/v2/sp/productAds/{id}')
} as const;

function bind(path:string,id:string|number):string {
  return path.replace('{id}',encodeURIComponent(String(id)));
}

export class SponsoredProductsReadService {
  constructor(private readonly client:AdsClient) {}

  listCampaigns(
    profileId:string,
    input:{
      stateFilter?:'ENABLED'|'PAUSED'|'ARCHIVED';
      campaignIdFilter?:Array<string|number>;
      pageSize?:number;
      startIndex?:number;
    }={}
  ) {
    return this.client.request(OPS.campaigns,profileId,{query:{
      stateFilter:input.stateFilter,
      campaignIdFilter:input.campaignIdFilter?.join(','),
      pageSize:input.pageSize,
      startIndex:input.startIndex
    }});
  }

  getCampaign(profileId:string,campaignId:string|number) {
    return this.client.request(
      {...OPS.campaign,path:bind(OPS.campaign.path,campaignId)},
      profileId
    );
  }

  listAdGroups(
    profileId:string,
    input:{
      stateFilter?:'ENABLED'|'PAUSED'|'ARCHIVED';
      campaignIdFilter?:Array<string|number>;
      adGroupIdFilter?:Array<string|number>;
      pageSize?:number;
      startIndex?:number;
    }={}
  ) {
    return this.client.request(OPS.adGroups,profileId,{query:{
      stateFilter:input.stateFilter,
      campaignIdFilter:input.campaignIdFilter?.join(','),
      adGroupIdFilter:input.adGroupIdFilter?.join(','),
      pageSize:input.pageSize,
      startIndex:input.startIndex
    }});
  }

  getAdGroup(profileId:string,adGroupId:string|number) {
    return this.client.request(
      {...OPS.adGroup,path:bind(OPS.adGroup.path,adGroupId)},
      profileId
    );
  }

  listKeywords(
    profileId:string,
    input:{
      stateFilter?:'ENABLED'|'PAUSED'|'ARCHIVED';
      campaignIdFilter?:Array<string|number>;
      adGroupIdFilter?:Array<string|number>;
      keywordIdFilter?:Array<string|number>;
      matchTypeFilter?:'EXACT'|'PHRASE'|'BROAD';
      pageSize?:number;
      startIndex?:number;
    }={}
  ) {
    return this.client.request(OPS.keywords,profileId,{query:{
      stateFilter:input.stateFilter,
      campaignIdFilter:input.campaignIdFilter?.join(','),
      adGroupIdFilter:input.adGroupIdFilter?.join(','),
      keywordIdFilter:input.keywordIdFilter?.join(','),
      matchTypeFilter:input.matchTypeFilter,
      pageSize:input.pageSize,
      startIndex:input.startIndex
    }});
  }

  getKeyword(profileId:string,keywordId:string|number) {
    return this.client.request(
      {...OPS.keyword,path:bind(OPS.keyword.path,keywordId)},
      profileId
    );
  }

  listTargets(
    profileId:string,
    input:{
      stateFilter?:'ENABLED'|'PAUSED'|'ARCHIVED';
      campaignIdFilter?:Array<string|number>;
      adGroupIdFilter?:Array<string|number>;
      pageSize?:number;
      startIndex?:number;
    }={}
  ) {
    return this.client.request(OPS.targets,profileId,{query:{
      stateFilter:input.stateFilter,
      campaignIdFilter:input.campaignIdFilter?.join(','),
      adGroupIdFilter:input.adGroupIdFilter?.join(','),
      pageSize:input.pageSize,
      startIndex:input.startIndex
    }});
  }

  getTarget(profileId:string,targetId:string|number) {
    return this.client.request(
      {...OPS.target,path:bind(OPS.target.path,targetId)},
      profileId
    );
  }

  listProductAds(
    profileId:string,
    input:{
      stateFilter?:'ENABLED'|'PAUSED'|'ARCHIVED';
      campaignIdFilter?:Array<string|number>;
      adGroupIdFilter?:Array<string|number>;
      pageSize?:number;
      startIndex?:number;
    }={}
  ) {
    return this.client.request(OPS.productAds,profileId,{query:{
      stateFilter:input.stateFilter,
      campaignIdFilter:input.campaignIdFilter?.join(','),
      adGroupIdFilter:input.adGroupIdFilter?.join(','),
      pageSize:input.pageSize,
      startIndex:input.startIndex
    }});
  }

  getProductAd(profileId:string,adId:string|number) {
    return this.client.request(
      {...OPS.productAd,path:bind(OPS.productAd.path,adId)},
      profileId
    );
  }
}
