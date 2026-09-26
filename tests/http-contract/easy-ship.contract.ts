import { describe, it, vi } from 'vitest';
import { EasyShipService } from '../../src/domains/easy-ship.js';
import { MID, PROFILE, assertContract, approved, mockRequest } from './harness.js';

export const COVERED_OP_IDS: string[] = [
  'easyShip.listHandoverSlots.2022-03-23',
  'easyShip.getScheduledPackage.2022-03-23',
  'easyShip.createScheduledPackage.2022-03-23',
  'easyShip.updateScheduledPackages.2022-03-23',
  'easyShip.createScheduledPackageBulk.2022-03-23',
];

export function defineContractTests() {
  describe('easy-ship http contract', () => {
    it('listHandoverSlots -> POST /easyShip/2022-03-23/timeSlot', async () => {
      const request = mockRequest();
      const svc = new EasyShipService({ request } as any);
      await svc.listHandoverSlots('ATVPDKIKX0DER', {} as any);
      assertContract(request, 'easyShip.listHandoverSlots.2022-03-23', '/easyShip/2022-03-23/timeSlot');
    });
    it('getScheduledPackage -> GET /easyShip/2022-03-23/package', async () => {
      const request = mockRequest();
      const svc = new EasyShipService({ request } as any);
      await svc.getScheduledPackage('ATVPDKIKX0DER', {} as any);
      assertContract(request, 'easyShip.getScheduledPackage.2022-03-23', '/easyShip/2022-03-23/package');
    });
    it('createScheduledPackage -> POST /easyShip/2022-03-23/package', async () => {
      const request = mockRequest();
      const svc = new EasyShipService({ request } as any);
      await approved('createScheduledPackage', () => svc.createScheduledPackage('ATVPDKIKX0DER', {amazonOrderId:'ORDER1'}));
      assertContract(request, 'easyShip.createScheduledPackage.2022-03-23', '/easyShip/2022-03-23/package');
    });
    it('updateScheduledPackages -> PATCH /easyShip/2022-03-23/package', async () => {
      const request = mockRequest();
      const svc = new EasyShipService({ request } as any);
      await approved('updateScheduledPackages', () => svc.updateScheduledPackages('ATVPDKIKX0DER', {updatePackageDetailsList:[{}]}));
      assertContract(request, 'easyShip.updateScheduledPackages.2022-03-23', '/easyShip/2022-03-23/package');
    });
    it('createScheduledPackageBulk -> POST /easyShip/2022-03-23/packages/bulk', async () => {
      const request = mockRequest();
      const svc = new EasyShipService({ request } as any);
      await approved('createScheduledPackageBulk', () => svc.createScheduledPackageBulk('ATVPDKIKX0DER', {orderScheduleDetailsList:[{}]}));
      assertContract(request, 'easyShip.createScheduledPackageBulk.2022-03-23', '/easyShip/2022-03-23/packages/bulk');
    });
  });
}
