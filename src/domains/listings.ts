import type { AmazonClient } from '../core/amazon-client.js';
import type { OperationDescriptor } from '../core/types.js';
import { assertExecutionAllowed } from '../core/policy.js';

export type ListingPatch = {
  op: 'add' | 'replace' | 'delete' | 'merge';
  path: string;
  value?: unknown[];
};

const ITEM_PATH='/listings/2021-08-01/items/{sellerId}/{sku}';

const GET: OperationDescriptor = {
  id:'listings.getListingsItem.2021-08-01',method:'GET',path:ITEM_PATH,
  risk:'read',defaultRatePerSecond:5,defaultBurst:10
};
const SEARCH: OperationDescriptor = {
  id:'listings.searchListingsItems.2021-08-01',method:'GET',path:'/listings/2021-08-01/items/{sellerId}',
  risk:'read',defaultRatePerSecond:5,defaultBurst:5
};
const PATCH: OperationDescriptor = {
  id:'listings.patchListingsItem.2021-08-01',method:'PATCH',path:ITEM_PATH,
  risk:'reversible-write',defaultRatePerSecond:5,defaultBurst:10
};
const PUT: OperationDescriptor = {
  id:'listings.putListingsItem.2021-08-01',method:'PUT',path:ITEM_PATH,
  risk:'high-risk-write',defaultRatePerSecond:5,defaultBurst:10
};
const DELETE: OperationDescriptor = {
  id:'listings.deleteListingsItem.2021-08-01',method:'DELETE',path:ITEM_PATH,
  risk:'high-risk-write',defaultRatePerSecond:5,defaultBurst:5
};

export class ListingsService {
  constructor(private readonly client:AmazonClient,private readonly sellerId:string) {}

  private itemPath(sku:string):string {
    return ITEM_PATH
      .replace('{sellerId}',encodeURIComponent(this.sellerId))
      .replace('{sku}',encodeURIComponent(sku));
  }

  get(marketplaceId:string,sku:string,includedData:string[]=[
    'summaries','attributes','issues','offers','fulfillmentAvailability','procurement'
  ]) {
    return this.client.request({...GET,path:this.itemPath(sku)},marketplaceId,{
      query:{marketplaceIds:marketplaceId,includedData:includedData.join(',')}
    });
  }

  search(marketplaceId:string,input:{
    pageSize?:number;pageToken?:string;sku?:string;status?:string;issueLocale?:string;
  }={}) {
    const path=SEARCH.path.replace('{sellerId}',encodeURIComponent(this.sellerId));
    return this.client.request({...SEARCH,path},marketplaceId,{query:{
      marketplaceIds:marketplaceId,
      pageSize:input.pageSize,
      pageToken:input.pageToken,
      sku:input.sku,
      status:input.status,
      issueLocale:input.issueLocale,
      includedData:'summaries,issues'
    }});
  }

  patch(marketplaceId:string,sku:string,input:{
    productType:string;patches:ListingPatch[];approved?:boolean;validationPreview?:boolean;
  }) {
    const preview=input.validationPreview!==false;
    assertExecutionAllowed({risk:PATCH.risk,approved:input.approved,dryRun:preview});
    return this.client.request({...PATCH,path:this.itemPath(sku)},marketplaceId,{
      query:{marketplaceIds:marketplaceId,mode:preview?'VALIDATION_PREVIEW':undefined},
      body:{productType:input.productType,patches:input.patches}
    });
  }

  put(marketplaceId:string,sku:string,input:{
    productType:string;attributes:Record<string,unknown>;approved?:boolean;validationPreview?:boolean;
  }) {
    const preview=input.validationPreview!==false;
    assertExecutionAllowed({risk:PUT.risk,approved:input.approved,dryRun:preview});
    return this.client.request({...PUT,path:this.itemPath(sku)},marketplaceId,{
      query:{marketplaceIds:marketplaceId,mode:preview?'VALIDATION_PREVIEW':undefined},
      body:{productType:input.productType,requirements:'LISTING',attributes:input.attributes}
    });
  }

  delete(marketplaceId:string,sku:string,issueLocale?:string,approved=false) {
    assertExecutionAllowed({risk:DELETE.risk,approved});
    return this.client.request({...DELETE,path:this.itemPath(sku)},marketplaceId,{
      query:{marketplaceIds:marketplaceId,issueLocale}
    });
  }
}
