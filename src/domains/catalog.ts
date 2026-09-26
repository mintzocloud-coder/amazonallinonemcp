import type { AmazonClient } from '../core/amazon-client.js';
import type { OperationDescriptor } from '../core/types.js';

export const SEARCH: OperationDescriptor = {
  id:'catalog.searchCatalogItems.2022-04-01', method:'GET', path:'/catalog/2022-04-01/items',
  risk:'read', defaultRatePerSecond:2, defaultBurst:2
};
export const GET: OperationDescriptor = {
  id:'catalog.getCatalogItem.2022-04-01', method:'GET', path:'/catalog/2022-04-01/items/{asin}',
  risk:'read', defaultRatePerSecond:2, defaultBurst:2
};

export class CatalogService {
  constructor(private readonly client: AmazonClient) {}
  search(marketplaceId: string, input: {
    keywords?: string; identifiers?: string[]; identifiersType?: string; pageToken?: string;
    includedData?: string[]; locale?: string; pageSize?: number;
    brandNames?: string[]; classificationIds?: string[];
  }) {
    return this.client.request(SEARCH, marketplaceId, {
      query: {
        marketplaceIds: marketplaceId,
        keywords: input.keywords,
        identifiers: input.identifiers?.join(','),
        identifiersType: input.identifiersType,
        pageToken: input.pageToken,
        includedData: input.includedData?.join(',') ?? 'summaries',
        locale: input.locale,
        pageSize: input.pageSize,
        brandNames: input.brandNames?.join(','),
        classificationIds: input.classificationIds?.join(',')
      }
    });
  }
  get(marketplaceId: string, asin: string, input: { includedData?: string[]; locale?: string } = {}) {
    const op={...GET,path:GET.path.replace('{asin}',encodeURIComponent(asin))};
    return this.client.request(op, marketplaceId, {
      query:{
        marketplaceIds:marketplaceId,
        includedData: input.includedData?.join(',') ?? 'attributes,images,productTypes,relationships,salesRanks,summaries',
        locale: input.locale
      }
    });
  }
}
