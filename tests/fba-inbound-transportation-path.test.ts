import { describe, expect, it, vi } from 'vitest';
import { FbaInboundV2024 } from '../src/domains/fba-inbound-v2024.js';

describe('listTransportationOptions official contract', () => {
  it('calls the plan-scoped path with no invented /shipments segment', async () => {
    const request = vi.fn().mockResolvedValue({ transportationOptions: [] });
    const service = new FbaInboundV2024({ request } as any);

    await service.listTransportationOptions('ATVPDKIKX0DER', 'PLAN1', 'SHIP1');

    expect(request).toHaveBeenCalledTimes(1);
    const [descriptor, marketplaceId] = request.mock.calls[0];
    expect(descriptor.method).toBe('GET');
    // Official Fulfillment Inbound v2024-03-20 contract:
    // GET /inbound/fba/2024-03-20/inboundPlans/{inboundPlanId}/transportationOptions
    expect(descriptor.path).toBe(
      '/inbound/fba/2024-03-20/inboundPlans/PLAN1/transportationOptions'
    );
    expect(descriptor.path).not.toContain('/shipments/');
    expect(marketplaceId).toBe('ATVPDKIKX0DER');
  });
});
