import type { AmazonClient } from '../core/amazon-client.js';
import type { OperationDescriptor } from '../core/types.js';

const SEARCH: OperationDescriptor = {
  id:'catalog.searchCatalogItems.2022-04-01', method:'GET', path:'/catalog/2022-04-01/items',
  risk:'read', defaultRatePerSecond:2, defaultBurst:2
};
const GET: OperationDescriptor = {
  id:'catalog.getCatalogItem.2022-04-01', method:'GET', path:'/catalog/2022-04-01/items/{asin}',
  risk:'read', defaultRatePerSecond:2, defaultBurst:2
};

export class CatalogService {
  constructor(private readonly client: AmazonClient) {}
  search(marketplaceId: string, input: { keywords?: string; identifiers?: string[]; identifiersType?: string; pageToken?: string }) {
    return this.client.request(SEARCH, marketplaceId, {
      query: {
        marketplaceIds: marketplaceId,
        keywords: input.keywords,
        identifiers: input.identifiers?.join(','),
        identifiersType: input.identifiersType,
        pageToken: input.pageToken,
        includedData: 'attributes,images,productTypes,relationships,salesRanks,summaries'
      }
    });
  }
  get(marketplaceId: string, asin: string) {
    const op={...GET,path:GET.path.replace('{asin}',encodeURIComponent(asin))};
    return this.client.request(op, marketplaceId, {
      query:{marketplaceIds:marketplaceId,includedData:'attributes,images,productTypes,relationships,salesRanks,summaries'}
    });
  }
}
