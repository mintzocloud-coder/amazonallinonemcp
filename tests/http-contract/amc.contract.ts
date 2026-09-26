import { describe, it } from 'vitest';
import { AmcService } from '../../src/ads/amc.js';
import { PROFILE, assertContract, mockRequest } from './harness.js';

export const COVERED_OP_IDS: string[] = [
  'ads.amc.createWorkflow', // covered by tests/ads-amc.test.ts
  'ads.amc.listWorkflows',
  'ads.amc.getWorkflow',
  'ads.amc.updateWorkflow', // covered by tests/ads-amc.test.ts
  'ads.amc.deleteWorkflow', // covered by tests/ads-amc.test.ts
  'ads.amc.createSchedule', // covered by tests/ads-amc.test.ts
  'ads.amc.listSchedules',
  'ads.amc.getSchedule',
  'ads.amc.updateSchedule', // covered by tests/ads-amc.test.ts
  'ads.amc.getTerms',
  'ads.amc.getAudienceMetadata',
];

export function defineContractTests() {
  describe('amc http contract', () => {
    it('listWorkflows -> GET /amc/reporting/{instanceId}/workflows', async () => {
      const request = mockRequest();
      const svc = new AmcService({ request } as any);
      await svc.listWorkflows(PROFILE, 'INSTANCE1');
      assertContract(request, 'ads.amc.listWorkflows', '/amc/reporting/INSTANCE1/workflows');
    });
    it('getWorkflow -> GET /amc/reporting/{instanceId}/workflows/{workflowId}', async () => {
      const request = mockRequest();
      const svc = new AmcService({ request } as any);
      await svc.getWorkflow(PROFILE, 'INSTANCE1', 'WORKFLOW1');
      assertContract(request, 'ads.amc.getWorkflow', '/amc/reporting/INSTANCE1/workflows/WORKFLOW1');
    });
    it('listSchedules -> GET /amc/reporting/{instanceId}/schedules', async () => {
      const request = mockRequest();
      const svc = new AmcService({ request } as any);
      await svc.listSchedules(PROFILE, 'INSTANCE1');
      assertContract(request, 'ads.amc.listSchedules', '/amc/reporting/INSTANCE1/schedules');
    });
    it('getSchedule -> GET /amc/reporting/{instanceId}/schedules/{scheduleId}', async () => {
      const request = mockRequest();
      const svc = new AmcService({ request } as any);
      await svc.getSchedule(PROFILE, 'INSTANCE1', 'SCHEDULE1');
      assertContract(request, 'ads.amc.getSchedule', '/amc/reporting/INSTANCE1/schedules/SCHEDULE1');
    });
    it('getTerms -> GET /amc/audiences/connections/terms', async () => {
      const request = mockRequest();
      const svc = new AmcService({ request } as any);
      await svc.getTerms(PROFILE);
      assertContract(request, 'ads.amc.getTerms', '/amc/audiences/connections/terms');
    });
    it('getAudienceMetadata -> GET /amc/audiences/metadata/{audienceId}', async () => {
      const request = mockRequest();
      const svc = new AmcService({ request } as any);
      await svc.getAudienceMetadata(PROFILE, 'AUDIENCE1');
      assertContract(request, 'ads.amc.getAudienceMetadata', '/amc/audiences/metadata/AUDIENCE1');
    });
  });
}
