import type { AmazonClient } from '../core/amazon-client.js';
import type { OperationDescriptor } from '../core/types.js';

const op=(id:string,path:string):OperationDescriptor=>({
  id:`customerFeedback.${id}.2024-06-01`,
  method:'GET',
  path,
  risk:'read',
  defaultRatePerSecond:1,
  defaultBurst:5
});

export const ITEM_TOPICS=op('getItemReviewTopics','/customerFeedback/2024-06-01/items/{asin}/reviews/topics');
export const ITEM_TRENDS=op('getItemReviewTrends','/customerFeedback/2024-06-01/items/{asin}/reviews/trends');
export const NODE_TOPICS=op('getBrowseNodeReviewTopics','/customerFeedback/2024-06-01/browseNodes/{browseNodeId}/reviews/topics');
export const NODE_TRENDS=op('getBrowseNodeReviewTrends','/customerFeedback/2024-06-01/browseNodes/{browseNodeId}/reviews/trends');

export class CustomerFeedbackService {
  constructor(private readonly client:AmazonClient) {}

  itemTopics(
    marketplaceId:string,
    asin:string,
    sortBy:'MENTIONS'|'STAR_RATING_IMPACT'='MENTIONS'
  ) {
    return this.client.request(
      {...ITEM_TOPICS,path:ITEM_TOPICS.path.replace('{asin}',encodeURIComponent(asin))},
      marketplaceId,
      {query:{marketplaceId,sortBy}}
    );
  }

  itemTrends(marketplaceId:string,asin:string) {
    return this.client.request(
      {...ITEM_TRENDS,path:ITEM_TRENDS.path.replace('{asin}',encodeURIComponent(asin))},
      marketplaceId,
      {query:{marketplaceId}}
    );
  }

  browseNodeTopics(
    marketplaceId:string,
    browseNodeId:string,
    sortBy:'MENTIONS'|'STAR_RATING_IMPACT'='MENTIONS'
  ) {
    return this.client.request(
      {...NODE_TOPICS,path:NODE_TOPICS.path.replace('{browseNodeId}',encodeURIComponent(browseNodeId))},
      marketplaceId,
      {query:{marketplaceId,sortBy}}
    );
  }

  browseNodeTrends(marketplaceId:string,browseNodeId:string) {
    return this.client.request(
      {...NODE_TRENDS,path:NODE_TRENDS.path.replace('{browseNodeId}',encodeURIComponent(browseNodeId))},
      marketplaceId,
      {query:{marketplaceId}}
    );
  }
}
