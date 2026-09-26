import { assertExecutionAllowed } from '../core/policy.js';
import {
  deepSubsetMismatches,
  verificationEvidence
} from '../core/verification.js';
import type { AdsClient, AdsOperation } from './client.js';

// Sponsored Products v3 negative targeting.
// Contract: amzn/ads-advanced-tools-docs Postman collection
// (Amazon_Ads_API.postman_collection.json) — SP "Negative keywords",
// "Campaign negative keywords", "Negative targets" and
// "Campaign negative targets" sections:
//   POST /sp/<resource>            create
//   PUT  /sp/<resource>            update
//   POST /sp/<resource>/delete     delete (id-filter body)
//   POST /sp/<resource>/list       list

export type SpNegativeMatchType='NEGATIVE_EXACT'|'NEGATIVE_PHRASE';
export type SpNegativeState='ENABLED'|'PAUSED'|'ARCHIVED';

export interface SpNegativeExpression {
  type:string;
  value:string;
}

export interface SpNegativeKeywordCreateItem {
  campaignId:string|number;
  adGroupId:string|number;
  keywordText:string;
  matchType:SpNegativeMatchType;
  state?:'ENABLED'|'PAUSED';
}

export interface SpCampaignNegativeKeywordCreateItem {
  campaignId:string|number;
  keywordText:string;
  matchType:SpNegativeMatchType;
  state?:'ENABLED'|'PAUSED';
}

export interface SpNegativeTargetCreateItem {
  campaignId:string|number;
  adGroupId:string|number;
  expression:SpNegativeExpression[];
  state?:'ENABLED'|'PAUSED';
}

export interface SpCampaignNegativeTargetCreateItem {
  campaignId:string|number;
  expression:SpNegativeExpression[];
  state?:'ENABLED'|'PAUSED';
}

function negOp(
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
  listNegativeKeywords:negOp(
    'listNegativeKeywords','POST','/sp/negativeKeywords/list','read'
  ),
  createNegativeKeywords:negOp(
    'createNegativeKeywords','POST','/sp/negativeKeywords'
  ),
  updateNegativeKeywords:negOp(
    'updateNegativeKeywords','PUT','/sp/negativeKeywords'
  ),
  deleteNegativeKeywords:negOp(
    'deleteNegativeKeywords','POST','/sp/negativeKeywords/delete'
  ),
  listCampaignNegativeKeywords:negOp(
    'listCampaignNegativeKeywords','POST','/sp/campaignNegativeKeywords/list','read'
  ),
  createCampaignNegativeKeywords:negOp(
    'createCampaignNegativeKeywords','POST','/sp/campaignNegativeKeywords'
  ),
  updateCampaignNegativeKeywords:negOp(
    'updateCampaignNegativeKeywords','PUT','/sp/campaignNegativeKeywords'
  ),
  deleteCampaignNegativeKeywords:negOp(
    'deleteCampaignNegativeKeywords','POST','/sp/campaignNegativeKeywords/delete'
  ),
  listNegativeTargets:negOp(
    'listNegativeTargets','POST','/sp/negativeTargets/list','read'
  ),
  createNegativeTargets:negOp(
    'createNegativeTargets','POST','/sp/negativeTargets'
  ),
  updateNegativeTargets:negOp(
    'updateNegativeTargets','PUT','/sp/negativeTargets'
  ),
  deleteNegativeTargets:negOp(
    'deleteNegativeTargets','POST','/sp/negativeTargets/delete'
  ),
  listCampaignNegativeTargets:negOp(
    'listCampaignNegativeTargets','POST','/sp/campaignNegativeTargets/list','read'
  ),
  createCampaignNegativeTargets:negOp(
    'createCampaignNegativeTargets','POST','/sp/campaignNegativeTargets'
  ),
  updateCampaignNegativeTargets:negOp(
    'updateCampaignNegativeTargets','PUT','/sp/campaignNegativeTargets'
  ),
  deleteCampaignNegativeTargets:negOp(
    'deleteCampaignNegativeTargets','POST','/sp/campaignNegativeTargets/delete'
  )
} as const;

interface NegativeKind {
  label:string;
  listOp:AdsOperation;
  createOp:AdsOperation;
  updateOp:AdsOperation;
  deleteOp:AdsOperation;
  createKey:string;
  updateKey:string;
  deleteFilterKey:string;
  idField:'keywordId'|'targetId';
}

const KINDS={
  keyword:{
    label:'Sponsored Products negative keyword',
    listOp:OPS.listNegativeKeywords,
    createOp:OPS.createNegativeKeywords,
    updateOp:OPS.updateNegativeKeywords,
    deleteOp:OPS.deleteNegativeKeywords,
    createKey:'negativeKeywords',
    updateKey:'negativeKeywords',
    deleteFilterKey:'negativeKeywordIdFilter',
    idField:'keywordId'
  },
  campaignKeyword:{
    label:'Sponsored Products campaign negative keyword',
    listOp:OPS.listCampaignNegativeKeywords,
    createOp:OPS.createCampaignNegativeKeywords,
    updateOp:OPS.updateCampaignNegativeKeywords,
    deleteOp:OPS.deleteCampaignNegativeKeywords,
    createKey:'campaignNegativeKeywords',
    updateKey:'campaignNegativeKeywords',
    deleteFilterKey:'campaignNegativeKeywordIdFilter',
    idField:'keywordId'
  },
  target:{
    label:'Sponsored Products negative target',
    listOp:OPS.listNegativeTargets,
    createOp:OPS.createNegativeTargets,
    updateOp:OPS.updateNegativeTargets,
    deleteOp:OPS.deleteNegativeTargets,
    createKey:'negativeTargetingClauses',
    updateKey:'negativeTargetingClauses',
    deleteFilterKey:'negativeTargetIdFilter',
    idField:'targetId'
  },
  campaignTarget:{
    label:'Sponsored Products campaign negative target',
    listOp:OPS.listCampaignNegativeTargets,
    createOp:OPS.createCampaignNegativeTargets,
    updateOp:OPS.updateCampaignNegativeTargets,
    deleteOp:OPS.deleteCampaignNegativeTargets,
    createKey:'campaignNegativeTargetingClauses',
    updateKey:'campaignNegativeTargetingClauses',
    deleteFilterKey:'campaignNegativeTargetIdFilter',
    idField:'targetId'
  }
} as const satisfies Record<string,NegativeKind>;

type NegativeKindKey=keyof typeof KINDS;

function idString(value:unknown):string|undefined {
  if(
    typeof value==='string' ||
    typeof value==='number'
  ){
    return String(value);
  }
  return undefined;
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

export class SponsoredProductsNegativesService {
  constructor(private readonly client:AdsClient) {}

  private listResource(
    kind:NegativeKind,
    profileId:string,
    campaignIdFilter?:Array<string|number>
  ) {
    return this.client.request<Record<string,unknown>[]>(
      kind.listOp,
      profileId,
      {
        body:campaignIdFilter?.length
          ? {
              campaignIdFilter:{
                include:campaignIdFilter.map(String)
              }
            }
          : {}
      }
    );
  }

  private async createResource(
    kindKey:NegativeKindKey,
    profileId:string,
    items:Record<string,unknown>[],
    approved?:boolean
  ) {
    const kind=KINDS[kindKey];
    assertExecutionAllowed({
      risk:'high-risk-write',
      approved
    });

    const result=await this.client.request<
      Array<Record<string,unknown>>
    >(
      kind.createOp,
      profileId,
      {body:{[kind.createKey]:items}}
    );

    const createdIds=result.map((row,index)=>{
      if(
        row?.code!==undefined &&
        row.code!=='SUCCESS'
      ){
        throw new Error(
          kind.label+
          ' create failed for item '+
          index+
          ': '+
          JSON.stringify(row)
        );
      }
      const id=idString(row?.[kind.idField]);
      if(!id){
        throw new Error(
          kind.label+
          ' create returned no '+
          kind.idField+
          ' for item '+
          index
        );
      }
      return id;
    });

    const campaignIds=[
      ...new Set(
        items
          .map(item=>idString(item.campaignId))
          .filter((id):id is string=>id!==undefined)
      )
    ];
    const listed=await this.listResource(
      kind,
      profileId,
      campaignIds.length?campaignIds:undefined
    );

    const mismatches:string[]=[];
    for(let i=0;i<items.length;i++){
      const item=items[i];
      const readBack=findById(
        listed,
        kind.idField,
        createdIds[i]
      );
      if(!readBack){
        mismatches.push(
          '$['+i+']: created '+
          kind.idField+' '+
          createdIds[i]+
          ' not found in read-back'
        );
        continue;
      }
      mismatches.push(
        ...deepSubsetMismatches(
          readBack.state,
          item.state??'ENABLED',
          '$['+i+'].state'
        )
      );
      if(item.keywordText!==undefined){
        mismatches.push(
          ...deepSubsetMismatches(
            readBack.keywordText,
            item.keywordText,
            '$['+i+'].keywordText'
          )
        );
      }
    }

    return {
      result,
      createdIds,
      ...verificationEvidence(
        {negatives:listed},
        mismatches
      )
    };
  }

  private async updateResource(
    kindKey:NegativeKindKey,
    profileId:string,
    items:Array<{id:string|number;state:SpNegativeState}>,
    campaignIdFilter:undefined|Array<string|number>,
    approved?:boolean
  ) {
    const kind=KINDS[kindKey];
    assertExecutionAllowed({
      risk:'high-risk-write',
      approved
    });

    const result=await this.client.request<
      Array<Record<string,unknown>>
    >(
      kind.updateOp,
      profileId,
      {
        body:{
          [kind.updateKey]:items.map(item=>({
            [kind.idField]:item.id,
            state:item.state
          }))
        }
      }
    );

    const listed=await this.listResource(
      kind,
      profileId,
      campaignIdFilter
    );

    const mismatches:string[]=[];
    for(const item of items){
      const id=String(item.id);
      const readBack=findById(
        listed,
        kind.idField,
        id
      );
      if(!readBack){
        mismatches.push(
          'updated '+
          kind.idField+' '+
          id+
          ' not found in read-back'
        );
        continue;
      }
      mismatches.push(
        ...deepSubsetMismatches(
          readBack.state,
          item.state,
          '$.'+kind.idField+'.state'
        )
      );
    }

    return {
      result,
      ...verificationEvidence(
        {negatives:listed},
        mismatches
      )
    };
  }

  private async deleteResource(
    kindKey:NegativeKindKey,
    profileId:string,
    ids:Array<string|number>,
    campaignIdFilter:undefined|Array<string|number>,
    approved?:boolean
  ) {
    const kind=KINDS[kindKey];
    assertExecutionAllowed({
      risk:'high-risk-write',
      approved
    });

    const result=await this.client.request(
      kind.deleteOp,
      profileId,
      {
        body:{
          [kind.deleteFilterKey]:{
            include:ids.map(String)
          }
        }
      }
    );

    const listed=await this.listResource(
      kind,
      profileId,
      campaignIdFilter
    );

    const mismatches:string[]=[];
    for(const id of ids){
      const idStr=String(id);
      if(findById(listed,kind.idField,idStr)){
        mismatches.push(
          'deleted '+
          kind.idField+' '+
          idStr+
          ' still present in read-back'
        );
      }
    }

    return {
      result,
      deletedIds:ids.map(String),
      ...verificationEvidence(
        {negatives:listed},
        mismatches
      )
    };
  }

  listNegativeKeywords(
    profileId:string,
    input:{
      campaignIdFilter?:Array<string|number>;
    }={}
  ) {
    return this.listResource(
      KINDS.keyword,
      profileId,
      input.campaignIdFilter
    );
  }

  createNegativeKeywords(
    profileId:string,
    input:{
      items:SpNegativeKeywordCreateItem[];
      approved?:boolean;
    }
  ) {
    return this.createResource(
      'keyword',
      profileId,
      input.items.map(item=>({
        campaignId:item.campaignId,
        adGroupId:item.adGroupId,
        keywordText:item.keywordText,
        matchType:item.matchType,
        state:item.state??'ENABLED'
      })),
      input.approved
    );
  }

  updateNegativeKeywords(
    profileId:string,
    input:{
      items:Array<{keywordId:string|number;state:SpNegativeState}>;
      campaignIdFilter?:Array<string|number>;
      approved?:boolean;
    }
  ) {
    return this.updateResource(
      'keyword',
      profileId,
      input.items.map(item=>({
        id:item.keywordId,
        state:item.state
      })),
      input.campaignIdFilter,
      input.approved
    );
  }

  deleteNegativeKeywords(
    profileId:string,
    input:{
      ids:Array<string|number>;
      campaignIdFilter?:Array<string|number>;
      approved?:boolean;
    }
  ) {
    return this.deleteResource(
      'keyword',
      profileId,
      input.ids,
      input.campaignIdFilter,
      input.approved
    );
  }

  listCampaignNegativeKeywords(
    profileId:string,
    input:{
      campaignIdFilter?:Array<string|number>;
    }={}
  ) {
    return this.listResource(
      KINDS.campaignKeyword,
      profileId,
      input.campaignIdFilter
    );
  }

  createCampaignNegativeKeywords(
    profileId:string,
    input:{
      items:SpCampaignNegativeKeywordCreateItem[];
      approved?:boolean;
    }
  ) {
    return this.createResource(
      'campaignKeyword',
      profileId,
      input.items.map(item=>({
        campaignId:item.campaignId,
        keywordText:item.keywordText,
        matchType:item.matchType,
        state:item.state??'ENABLED'
      })),
      input.approved
    );
  }

  updateCampaignNegativeKeywords(
    profileId:string,
    input:{
      items:Array<{keywordId:string|number;state:SpNegativeState}>;
      campaignIdFilter?:Array<string|number>;
      approved?:boolean;
    }
  ) {
    return this.updateResource(
      'campaignKeyword',
      profileId,
      input.items.map(item=>({
        id:item.keywordId,
        state:item.state
      })),
      input.campaignIdFilter,
      input.approved
    );
  }

  deleteCampaignNegativeKeywords(
    profileId:string,
    input:{
      ids:Array<string|number>;
      campaignIdFilter?:Array<string|number>;
      approved?:boolean;
    }
  ) {
    return this.deleteResource(
      'campaignKeyword',
      profileId,
      input.ids,
      input.campaignIdFilter,
      input.approved
    );
  }

  listNegativeTargets(
    profileId:string,
    input:{
      campaignIdFilter?:Array<string|number>;
    }={}
  ) {
    return this.listResource(
      KINDS.target,
      profileId,
      input.campaignIdFilter
    );
  }

  createNegativeTargets(
    profileId:string,
    input:{
      items:SpNegativeTargetCreateItem[];
      approved?:boolean;
    }
  ) {
    return this.createResource(
      'target',
      profileId,
      input.items.map(item=>({
        campaignId:item.campaignId,
        adGroupId:item.adGroupId,
        expression:item.expression,
        state:item.state??'ENABLED'
      })),
      input.approved
    );
  }

  updateNegativeTargets(
    profileId:string,
    input:{
      items:Array<{targetId:string|number;state:SpNegativeState}>;
      campaignIdFilter?:Array<string|number>;
      approved?:boolean;
    }
  ) {
    return this.updateResource(
      'target',
      profileId,
      input.items.map(item=>({
        id:item.targetId,
        state:item.state
      })),
      input.campaignIdFilter,
      input.approved
    );
  }

  deleteNegativeTargets(
    profileId:string,
    input:{
      ids:Array<string|number>;
      campaignIdFilter?:Array<string|number>;
      approved?:boolean;
    }
  ) {
    return this.deleteResource(
      'target',
      profileId,
      input.ids,
      input.campaignIdFilter,
      input.approved
    );
  }

  listCampaignNegativeTargets(
    profileId:string,
    input:{
      campaignIdFilter?:Array<string|number>;
    }={}
  ) {
    return this.listResource(
      KINDS.campaignTarget,
      profileId,
      input.campaignIdFilter
    );
  }

  createCampaignNegativeTargets(
    profileId:string,
    input:{
      items:SpCampaignNegativeTargetCreateItem[];
      approved?:boolean;
    }
  ) {
    return this.createResource(
      'campaignTarget',
      profileId,
      input.items.map(item=>({
        campaignId:item.campaignId,
        expression:item.expression,
        state:item.state??'ENABLED'
      })),
      input.approved
    );
  }

  updateCampaignNegativeTargets(
    profileId:string,
    input:{
      items:Array<{targetId:string|number;state:SpNegativeState}>;
      campaignIdFilter?:Array<string|number>;
      approved?:boolean;
    }
  ) {
    return this.updateResource(
      'campaignTarget',
      profileId,
      input.items.map(item=>({
        id:item.targetId,
        state:item.state
      })),
      input.campaignIdFilter,
      input.approved
    );
  }

  deleteCampaignNegativeTargets(
    profileId:string,
    input:{
      ids:Array<string|number>;
      campaignIdFilter?:Array<string|number>;
      approved?:boolean;
    }
  ) {
    return this.deleteResource(
      'campaignTarget',
      profileId,
      input.ids,
      input.campaignIdFilter,
      input.approved
    );
  }
}
