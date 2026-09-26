import { describe, it, vi } from 'vitest';
import { UploadsService } from '../../src/domains/uploads.js';
import { MID, assertContract, mockRequest } from './harness.js';

// Hand-written: the {resource} template parameter comes from inside the input
// object, and the method performs a follow-up fetch() PUT to the signed URL,
// which is stubbed here (mock HTTP only).
export const COVERED_OP_IDS: string[] = [
  'uploads.createUploadDestinationForResource.2020-11-01',
];

export function defineContractTests() {
  describe('uploads http contract', () => {
    it('createAndUpload -> POST /uploads/2020-11-01/uploadDestinations/{resource}', async () => {
      const request = vi.fn().mockResolvedValue({ uploadDestinationId: 'UD1', url: 'https://example.com/upload' });
      vi.stubGlobal('fetch', vi.fn().mockResolvedValue({ ok: true }));
      try {
        const svc = new UploadsService({ request } as any);
        await svc.createAndUpload(MID, { resource: 'contentDocuments', content: 'x', contentType: 'text/plain' });
        assertContract(request, 'uploads.createUploadDestinationForResource.2020-11-01', '/uploads/2020-11-01/uploadDestinations/contentDocuments');
      } finally {
        vi.unstubAllGlobals();
      }
    });
  });
}
