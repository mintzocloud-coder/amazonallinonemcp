import { describe, expect, it } from 'vitest';
import { validateLegacyTenantSnapshots } from '../src/distributed/migration-validation.js';

const connection = {
  sellerId: 'seller-1',
  label: 'Store',
  marketplaceIds: ['ATVPDKIKX0DER'],
  refreshToken: 'synthetic-secret-token',
  isPrimary: true,
  connectedAt: 1,
  lastUsedAt: 2
};

function snapshot() {
  return {
    connections: { families: { 'family-1': { connections: [structuredClone(connection)] } } },
    plans: {
      plans: { 'client-1': { plan: 'free', updatedAt: '2026-10-30T01:00:00.000Z' } },
      usage: { 'client-1': { day: '2026-10-30', count: 20 } }
    }
  };
}

const malformedConnections: Array<[string, () => ReturnType<typeof snapshot>]> = [
  ['null family', () => { const s = snapshot(); (s.connections.families as Record<string, unknown>)['family-1'] = null; return s; }],
  ['duplicate seller', () => { const s = snapshot(); s.connections.families['family-1'].connections.push(structuredClone(connection)); return s; }],
  ['no primary', () => { const s = snapshot(); s.connections.families['family-1'].connections[0].isPrimary = false; return s; }],
  ['invalid marketplace list', () => { const s = snapshot(); (s.connections.families['family-1'].connections[0] as unknown as Record<string, unknown>).marketplaceIds = 'US'; return s; }],
  ['invalid refresh token', () => { const s = snapshot(); (s.connections.families['family-1'].connections[0] as unknown as Record<string, unknown>).refreshToken = 123; return s; }],
  ['invalid timestamp', () => { const s = snapshot(); s.connections.families['family-1'].connections[0].lastUsedAt = -1; return s; }]
];

const malformedPlans: Array<[string, unknown]> = [
  ['array root', { plans: [], usage: {} }],
  ['invalid plan', { plans: { 'client-1': { plan: 'premium', updatedAt: '2026-10-30' } }, usage: {} }],
  ['impossible calendar day', { plans: {}, usage: { 'client-1': { day: '2026-02-31', count: 1 } } }],
  ['negative usage', { plans: {}, usage: { 'client-1': { day: '2026-10-30', count: -1 } } }],
  ['fractional usage', { plans: {}, usage: { 'client-1': { day: '2026-10-30', count: 0.5 } } }],
  ['missing usage', { plans: {} }]
];

describe('legacy tenant migration snapshot validation', () => {
  it('accepts complete valid snapshots and empty installations', () => {
    const { connections, plans } = snapshot();
    expect(validateLegacyTenantSnapshots(connections, plans))
      .toEqual({ connections, plans });
    expect(validateLegacyTenantSnapshots(
      { families: {} }, { plans: {}, usage: {} }
    )).toEqual({ connections: { families: {} }, plans: { plans: {}, usage: {} } });
  });

  it.each(malformedConnections)('rejects %s without exposing credentials', (_name, build) => {
    const { connections, plans } = build();
    let message = '';
    try {
      validateLegacyTenantSnapshots(connections, plans);
    } catch (error) {
      message = String(error);
    }
    expect(message).toMatch(/Invalid|primary/);
    expect(message).not.toContain('synthetic-secret-token');
    expect(message).not.toContain('seller-1');
  });

  it.each(malformedPlans)('rejects malformed plan/usage snapshot: %s', (_name, plans) => {
    expect(() => validateLegacyTenantSnapshots({ families: {} }, plans))
      .toThrow(/Invalid legacy/);
  });
});
