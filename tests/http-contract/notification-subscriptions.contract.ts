import { describe, it, vi } from 'vitest';
import { NotificationSubscriptionsService } from '../../src/domains/notification-subscriptions.js';
import { MID, PROFILE, assertContract, approved, mockRequest } from './harness.js';

export const COVERED_OP_IDS: string[] = [
  'notifications.getSubscriptions',
  'notifications.getSubscription',
  'notifications.getSubscriptionById',
  'notifications.testNotification',
  'notifications.deleteSubscription',
  'notifications.createSubscription',
];

export function defineContractTests() {
  describe('notification-subscriptions http contract', () => {
    it('list -> GET /notifications/v1/subscriptions', async () => {
      const request = mockRequest();
      const svc = new NotificationSubscriptionsService({ request } as any);
      await svc.list('ATVPDKIKX0DER', {notificationType:'x'});
      assertContract(request, 'notifications.getSubscriptions', '/notifications/v1/subscriptions');
    });
    it('get -> GET /notifications/v1/subscriptions/{notificationType}', async () => {
      const request = mockRequest();
      const svc = new NotificationSubscriptionsService({ request } as any);
      await svc.get('ATVPDKIKX0DER', 'NOTIFICATIONTYPE1');
      assertContract(request, 'notifications.getSubscription', '/notifications/v1/subscriptions/NOTIFICATIONTYPE1');
    });
    it('getById -> GET /notifications/v1/subscriptions/{notificationType}/{subscriptionId}', async () => {
      const request = mockRequest();
      const svc = new NotificationSubscriptionsService({ request } as any);
      await svc.getById('ATVPDKIKX0DER', 'NOTIFICATIONTYPE1', 'SUBSCRIPTION1');
      assertContract(request, 'notifications.getSubscriptionById', '/notifications/v1/subscriptions/NOTIFICATIONTYPE1/SUBSCRIPTION1');
    });
    it('test -> POST /notifications/v1/subscriptions/{notificationType}/testNotification', async () => {
      const request = mockRequest();
      const svc = new NotificationSubscriptionsService({ request } as any);
      await approved('test', () => svc.test('ATVPDKIKX0DER', 'NOTIFICATIONTYPE1'));
      assertContract(request, 'notifications.testNotification', '/notifications/v1/subscriptions/NOTIFICATIONTYPE1/testNotification');
    });
    it('delete -> DELETE /notifications/v1/subscriptions/{notificationType}/{subscriptionId}', async () => {
      const request = mockRequest();
      const svc = new NotificationSubscriptionsService({ request } as any);
      await approved('delete', () => svc.delete('ATVPDKIKX0DER', 'NOTIFICATIONTYPE1', 'SUBSCRIPTION1'));
      assertContract(request, 'notifications.deleteSubscription', '/notifications/v1/subscriptions/NOTIFICATIONTYPE1/SUBSCRIPTION1');
    });
    it('create -> POST /notifications/v1/subscriptions/{notificationType}', async () => {
      const request = mockRequest({payload:{subscriptionId:'SUB1',payloadVersion:'1.0'}}, {payload:{subscriptionId:'SUB1',payloadVersion:'1.0'}});
      const svc = new NotificationSubscriptionsService({ request } as any);
      await approved('create', () => svc.create(MID, {notificationType:'BRANDED_ITEM_CONTENT_CHANGE',destinationId:'DEST1'}));
      assertContract(request, 'notifications.createSubscription', '/notifications/v1/subscriptions/BRANDED_ITEM_CONTENT_CHANGE');
    });
  });
}
