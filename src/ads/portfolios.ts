import { assertExecutionAllowed } from '../core/policy.js';
import {
  deepSubsetMismatches,
  verificationEvidence
} from '../core/verification.js';
import type { AdsClient, AdsOperation } from './client.js';

// Portfolios v3.
// Contract: Amazon Ads API portfolios endpoints. Portfolio APIs use the
// versioned media type application/vnd.spPortfolio.v3+json as the Accept
// header. Endpoints:
//   POST /portfolios/list          list (body: filters)
//   POST /portfolios               create
//   PUT  /portfolios               update
//   POST /portfolios/budget/usage  budget usage
export const PORTFOLIO_V3_ACCEPT='application/vnd.spPortfolio.v3+json';

function op(
  id:string,
  method:AdsOperation['method'],
  path:string,
  risk:AdsOperation['risk']='read'
):AdsOperation {
  return {
    id:`ads.portfolios.${id}.v3`,
    method,
    path,
    risk,
    defaultRatePerSecond:1,
    defaultBurst:5
  };
}

export const OPS= {
  list:op('list','POST','/portfolios/list'),
  create:op('create','POST','/portfolios','high-risk-write'),
  update:op('update','PUT','/portfolios','high-risk-write'),
  budgetUsage:op('budgetUsage','POST','/portfolios/budget/usage')
} as const;

function versionedHeaders():Record<string,string> {
  return {Accept:PORTFOLIO_V3_ACCEPT};
}

export type PortfolioState='enabled'|'paused'|'archived';

export interface PortfolioCreateInput {
  name:string;
  state:PortfolioState;
  budget?:Record<string,unknown>;
}

export interface PortfolioUpdateInput {
  portfolioId:string|number;
  name?:string;
  state?:PortfolioState;
  budget?:Record<string,unknown>;
}

interface PortfolioListRow {
  portfolioId?:string|number;
  name?:string;
  state?:string;
}

function idString(value:unknown):string|undefined {
  if(typeof value==='string'||typeof value==='number'){
    return String(value);
  }
  return undefined;
}

export class PortfoliosService {
  constructor(private readonly client:AdsClient) {}

  listPortfolios(
    profileId:string,
    input:{
      portfolioIdFilter?:Array<string|number>;
      nameFilter?:string;
      stateFilter?:PortfolioState;
      nextToken?:string;
    }={}
  ) {
    return this.client.request<{portfolios:PortfolioListRow[];nextToken?:string}>(
      OPS.list,
      profileId,
      {
        body:{
          ...(input.portfolioIdFilter!==undefined
            ? {portfolioIdFilter:input.portfolioIdFilter}
            : {}),
          ...(input.nameFilter!==undefined
            ? {nameFilter:input.nameFilter}
            : {}),
          ...(input.stateFilter!==undefined
            ? {stateFilter:input.stateFilter}
            : {}),
          ...(input.nextToken!==undefined
            ? {nextToken:input.nextToken}
            : {})
        },
        headers:versionedHeaders()
      }
    );
  }

  async createPortfolios(
    profileId:string,
    input:{
      portfolios:PortfolioCreateInput[];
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
      OPS.create,
      profileId,
      {
        body:{portfolios:input.portfolios},
        headers:versionedHeaders()
      }
    );

    const createdIds=result
      .map(row=>idString(row.portfolioId))
      .filter((id):id is string=>id!==undefined);
    if(createdIds.length!==input.portfolios.length){
      throw new Error(
        'Portfolio create returned '+
        result.length+
        ' rows for '+
        input.portfolios.length+
        ' requested portfolios: '+
        JSON.stringify(result)
      );
    }

    const readBack=await this.listPortfolios(
      profileId,
      {portfolioIdFilter:createdIds}
    );
    const mismatches:string[]=[];
    for(let i=0;i<input.portfolios.length;i++){
      const expected=input.portfolios[i];
      const row=readBack.portfolios.find(
        item=>idString(item.portfolioId)===createdIds[i]
      );
      if(!row){
        mismatches.push(
          '$.portfolios['+i+']: created portfolioId '+
          createdIds[i]+
          ' not found in read-back'
        );
        continue;
      }
      mismatches.push(
        ...deepSubsetMismatches(
          row,
          {name:expected.name,state:expected.state},
          '$.portfolios['+i+']'
        )
      );
    }

    return {
      result,
      portfolioIds:createdIds,
      ...verificationEvidence(readBack,mismatches)
    };
  }

  async updatePortfolios(
    profileId:string,
    input:{
      portfolios:PortfolioUpdateInput[];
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
      OPS.update,
      profileId,
      {
        body:{portfolios:input.portfolios},
        headers:versionedHeaders()
      }
    );

    const updatedIds=input.portfolios.map(
      item=>String(item.portfolioId)
    );
    const readBack=await this.listPortfolios(
      profileId,
      {portfolioIdFilter:updatedIds}
    );
    const mismatches:string[]=[];
    for(const expected of input.portfolios){
      const row=readBack.portfolios.find(
        item=>idString(item.portfolioId)===String(expected.portfolioId)
      );
      if(!row){
        mismatches.push(
          '$.portfolios: portfolioId '+
          expected.portfolioId+
          ' not found in read-back'
        );
        continue;
      }
      mismatches.push(
        ...deepSubsetMismatches(
          row,
          {
            name:expected.name,
            state:expected.state
          },
          '$.portfolios['+String(expected.portfolioId)+']'
        )
      );
    }

    return {
      result,
      ...verificationEvidence(readBack,mismatches)
    };
  }

  portfolioBudgetUsage(
    profileId:string,
    input:{
      portfolioIdFilter?:Array<string|number>;
      nextToken?:string;
    }={}
  ) {
    return this.client.request<Record<string,unknown>>(
      OPS.budgetUsage,
      profileId,
      {
        body:{
          ...(input.portfolioIdFilter!==undefined
            ? {portfolioIdFilter:input.portfolioIdFilter}
            : {}),
          ...(input.nextToken!==undefined
            ? {nextToken:input.nextToken}
            : {})
        },
        headers:versionedHeaders()
      }
    );
  }
}
