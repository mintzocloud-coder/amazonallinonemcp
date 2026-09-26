import { describe, it, vi } from 'vitest';
import { NotificationDestinationsService } from '../../src/domains/notification-destinations.js';
import { MID, PROFILE, assertContract, approved, mockRequest } from './harness.js';

export const COVERED_OP_IDS: string[] = [
  'notifications.getDestinations.v1',
  'notifications.getDestination.v1',
  'notifications.createDestination.v1',
  'notifications.deleteDestination.v1',
];

export function defineContractTests() {
  describe('notification-destinations http contract', () => {
    it('list -> GET /notifications/v1/destinations', async () => {
      const request = mockRequest();
      const svc = new NotificationDestinationsService({ request } as any);
      await svc.list('ATVPDKIKX0DER');
      assertContract(request, 'notifications.getDestinations.v1', '/notifications/v1/destinations');
    });
    it('get -> GET /notifications/v1/destinations/{destinationId}', async () => {
      const request = mockRequest();
      const svc = new NotificationDestinationsService({ request } as any);
      await svc.get('ATVPDKIKX0DER', 'DESTINATION1');
      assertContract(request, 'notifications.getDestination.v1', '/notifications/v1/destinations/DESTINATION1');
    });
    it('create -> POST /notifications/v1/destinations', async () => {
      const request = mockRequest({payload:{destinationId:'DEST1',name:'x'}}, {payload:{destinationId:'DEST1',name:'x'}});
      const svc = new NotificationDestinationsService({ request } as any);
      await approved('create', () => svc.create('ATVPDKIKX0DER', {} as any));
      assertContract(request, 'notifications.createDestination.v1', '/notifications/v1/destinations');
    });
    it('delete -> DELETE /notifications/v1/destinations/{destinationId}', async () => {
      const request = mockRequest();
      const svc = new NotificationDestinationsService({ request } as any);
      await approved('delete', () => svc.delete('ATVPDKIKX0DER', 'DESTINATION1'));
      assertContract(request, 'notifications.deleteDestination.v1', '/notifications/v1/destinations/DESTINATION1');
    });
  });
}
