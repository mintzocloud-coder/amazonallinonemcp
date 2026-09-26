import { describe, it, vi } from 'vitest';
import { CustomerFeedbackService } from '../../src/domains/customer-feedback.js';
import { MID, PROFILE, assertContract, approved, mockRequest } from './harness.js';

export const COVERED_OP_IDS: string[] = [
  'customerFeedback.getItemReviewTopics.2024-06-01',
  'customerFeedback.getItemReviewTrends.2024-06-01',
  'customerFeedback.getBrowseNodeReviewTopics.2024-06-01',
  'customerFeedback.getBrowseNodeReviewTrends.2024-06-01',
];

export function defineContractTests() {
  describe('customer-feedback http contract', () => {
    it('itemTopics -> GET /customerFeedback/2024-06-01/items/{asin}/reviews/topics', async () => {
      const request = mockRequest();
      const svc = new CustomerFeedbackService({ request } as any);
      await svc.itemTopics('ATVPDKIKX0DER', 'ASIN1');
      assertContract(request, 'customerFeedback.getItemReviewTopics.2024-06-01', '/customerFeedback/2024-06-01/items/ASIN1/reviews/topics');
    });
    it('itemTrends -> GET /customerFeedback/2024-06-01/items/{asin}/reviews/trends', async () => {
      const request = mockRequest();
      const svc = new CustomerFeedbackService({ request } as any);
      await svc.itemTrends('ATVPDKIKX0DER', 'ASIN1');
      assertContract(request, 'customerFeedback.getItemReviewTrends.2024-06-01', '/customerFeedback/2024-06-01/items/ASIN1/reviews/trends');
    });
    it('browseNodeTopics -> GET /customerFeedback/2024-06-01/browseNodes/{browseNodeId}/reviews/topics', async () => {
      const request = mockRequest();
      const svc = new CustomerFeedbackService({ request } as any);
      await svc.browseNodeTopics('ATVPDKIKX0DER', 'BROWSENODE1');
      assertContract(request, 'customerFeedback.getBrowseNodeReviewTopics.2024-06-01', '/customerFeedback/2024-06-01/browseNodes/BROWSENODE1/reviews/topics');
    });
    it('browseNodeTrends -> GET /customerFeedback/2024-06-01/browseNodes/{browseNodeId}/reviews/trends', async () => {
      const request = mockRequest();
      const svc = new CustomerFeedbackService({ request } as any);
      await svc.browseNodeTrends('ATVPDKIKX0DER', 'BROWSENODE1');
      assertContract(request, 'customerFeedback.getBrowseNodeReviewTrends.2024-06-01', '/customerFeedback/2024-06-01/browseNodes/BROWSENODE1/reviews/trends');
    });
  });
}
