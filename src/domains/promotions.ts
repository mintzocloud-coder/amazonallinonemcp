import type { AmazonClient } from '../core/amazon-client.js';
import type { OperationDescriptor } from '../core/types.js';

// Promotions API v2025-12-01 (launched Aug 2026). Read-only: the official
// model defines search/get operations for deals, coupons, price discounts and
// basket-building promotions. No create/update/delete operations exist in this
// version, so there are no mutating methods and no approval gates here.
const op=(id:string,method:OperationDescriptor['method'],path:string,risk:OperationDescriptor['risk']='read'):OperationDescriptor=>({
  id:`promotions.${id}.2025-12-01`,method,path,risk,defaultRatePerSecond:2,defaultBurst:30
});
export const SEARCH=op('searchPromotions','GET','/promotions/2025-12-01/promotions');
export const GET=op('getPromotion','GET','/promotions/2025-12-01/promotions/{promotionId}');
export const GET_SELECTION=op('getSelection','GET','/promotions/2025-12-01/promotions/{promotionId}/selections/{selectionId}');

export type PromotionStatus=
  'PROCESSING'|'UPCOMING'|'RUNNING'|'EXPIRED'|'FAILED'|'CANCELLING'|'CANCELLED';
export type PromotionType='BASKET_BUILDING'|'DEAL'|'PRICE_DISCOUNT'|'COUPON';
export type PromotionRevision='LATEST'|'PUBLISHED'|'ANY';

export interface SearchPromotionsInput {
  locale?:string;
  statuses?:PromotionStatus[];
  asins?:string[];
  skus?:string[];
  promotionTypes?:PromotionType[];
  startDateBefore?:string;
  startDateAfter?:string;
  endDateBefore?:string;
  endDateAfter?:string;
  updateDateAfter?:string;
  updateDateBefore?:string;
  paginationToken?:string;
  revision?:PromotionRevision;
  limit?:number;
  includedData?:('ISSUES'|'CUSTOMER_SEGMENTS')[];
}

export interface GetPromotionInput {
  includedData?:('ISSUES'|'SELECTION'|'CUSTOMER_SEGMENTS')[];
  locale?:string;
}

export interface GetSelectionInput {
  locale?:string;
  paginationToken?:string;
  limit?:number;
  includedData?:('ISSUES')[];
}

// Array-valued query params are sent comma-delimited per the official model.
const csv=(values?:string[]):string|undefined=>
  values&&values.length>0?values.join(','):undefined;

export class PromotionsService {
  constructor(private readonly client:AmazonClient) {}
  search(marketplaceId:string,input:SearchPromotionsInput={}) {
    return this.client.request(SEARCH,marketplaceId,{query:{
      marketplaceIds:marketplaceId,
      locale:input.locale,
      statuses:csv(input.statuses),
      asins:csv(input.asins),
      skus:csv(input.skus),
      promotionTypes:csv(input.promotionTypes),
      startDateBefore:input.startDateBefore,
      startDateAfter:input.startDateAfter,
      endDateBefore:input.endDateBefore,
      endDateAfter:input.endDateAfter,
      updateDateAfter:input.updateDateAfter,
      updateDateBefore:input.updateDateBefore,
      paginationToken:input.paginationToken,
      revision:input.revision,
      limit:input.limit,
      includedData:csv(input.includedData)
    }});
  }
  get(marketplaceId:string,promotionId:string,input:GetPromotionInput={}) {
    return this.client.request(
      {
        ...GET,
        path:GET.path.replace(
          '{promotionId}',
          encodeURIComponent(promotionId)
        )
      },
      marketplaceId,
      {query:{
        includedData:csv(input.includedData),
        locale:input.locale
      }}
    );
  }
  getSelection(
    marketplaceId:string,
    promotionId:string,
    selectionId:string,
    revisionId:number,
    input:GetSelectionInput={}
  ) {
    return this.client.request(
      {
        ...GET_SELECTION,
        path:GET_SELECTION.path
          .replace(
            '{promotionId}',
            encodeURIComponent(promotionId)
          )
          .replace(
            '{selectionId}',
            encodeURIComponent(selectionId)
          )
      },
      marketplaceId,
      {query:{
        revisionId,
        locale:input.locale,
        paginationToken:input.paginationToken,
        limit:input.limit,
        includedData:csv(input.includedData)
      }}
    );
  }
}
