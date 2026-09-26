import type { AmazonClient } from '../core/amazon-client.js';
import type { OperationDescriptor } from '../core/types.js';
import { assertExecutionAllowed } from '../core/policy.js';

const CREATE_DOC: OperationDescriptor = {
  id: 'feeds.createFeedDocument',
  method: 'POST',
  path: '/feeds/2021-06-30/documents',
  risk: 'reversible-write',
  defaultRatePerSecond: 0.0222,
  defaultBurst: 10
};

const CREATE_FEED: OperationDescriptor = {
  id: 'feeds.createFeed',
  method: 'POST',
  path: '/feeds/2021-06-30/feeds',
  risk: 'high-risk-write',
  defaultRatePerSecond: 0.0222,
  defaultBurst: 10
};

const GET_FEED: OperationDescriptor = {
  id: 'feeds.getFeed',
  method: 'GET',
  path: '/feeds/2021-06-30/feeds/{feedId}',
  risk: 'read',
  defaultRatePerSecond: 2,
  defaultBurst: 15
};

const GET_DOC: OperationDescriptor = {
  id: 'feeds.getFeedDocument',
  method: 'GET',
  path: '/feeds/2021-06-30/documents/{documentId}',
  risk: 'read',
  defaultRatePerSecond: 0.0222,
  defaultBurst: 15
};

export class ListingsFeedService {
  constructor(private readonly client: AmazonClient) {}

  async submitJsonListingsFeed(marketplaceId: string, document: unknown, approved = false) {
    assertExecutionAllowed({ risk: 'high-risk-write', approved });

    const created = await this.client.request<{ feedDocumentId: string; url: string }>(
      CREATE_DOC,
      marketplaceId,
      { body: { contentType: 'application/json; charset=UTF-8' } }
    );

    const upload = await fetch(created.url, {
      method: 'PUT',
      headers: { 'content-type': 'application/json; charset=UTF-8' },
      body: JSON.stringify(document)
    });
    if (!upload.ok) throw new Error(`Feed document upload failed: ${upload.status}`);

    return this.client.request<{ feedId: string }>(CREATE_FEED, marketplaceId, {
      body: {
        feedType: 'JSON_LISTINGS_FEED',
        marketplaceIds: [marketplaceId],
        inputFeedDocumentId: created.feedDocumentId
      }
    });
  }

  getFeed(marketplaceId: string, feedId: string) {
    const op = { ...GET_FEED, path: GET_FEED.path.replace('{feedId}', encodeURIComponent(feedId)) };
    return this.client.request(op, marketplaceId);
  }

  getFeedDocument(marketplaceId: string, documentId: string) {
    const op = { ...GET_DOC, path: GET_DOC.path.replace('{documentId}', encodeURIComponent(documentId)) };
    return this.client.request(op, marketplaceId);
  }
}
