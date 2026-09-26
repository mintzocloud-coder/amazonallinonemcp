import { describe, it, vi } from 'vitest';
import { AdsClient } from '../../src/ads/client.js';
import { assertContract } from './harness.js';

// Hand-written: AdsClient.listProfiles calls its own request() method, so the
// test shadows the instance request with a mock and asserts the descriptor.
export const COVERED_OP_IDS: string[] = [
  'ads.profiles.list.v2',
];

export function defineContractTests() {
  describe('client http contract', () => {
    it('listProfiles -> GET /v2/profiles', async () => {
      const request = vi.fn().mockResolvedValue([]);
      const client = new AdsClient({} as any, 'client-id', 'NA' as any, []);
      (client as unknown as { request: unknown }).request = request;
      await client.listProfiles();
      assertContract(request, 'ads.profiles.list.v2', '/v2/profiles');
    });
  });
}
