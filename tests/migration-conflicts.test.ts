import { describe, expect, it } from 'vitest';
import type { SellerConnectionFamily } from '../src/auth/seller-connections.js';
import {
  assertMatchingMigratedFamily,
  assertMatchingMigratedPlan
} from '../src/distributed/migration-conflicts.js';

const legacy: SellerConnectionFamily = {
  connections: [{
    sellerId: 'seller-1',
    label: 'Store',
    marketplaceIds: ['ATVPDKIKX0DER'],
    refreshToken: 'sensitive-legacy-refresh-token',
    isPrimary: true,
    connectedAt: 1,
    lastUsedAt: 2
  }]
};

describe('legacy migration resume conflict protection', () => {
  it('accepts an exact previously imported seller family', () => {
    expect(() => assertMatchingMigratedFamily(
      structuredClone(legacy), legacy, 'family-1'
    )).not.toThrow();
  });

  it('refuses to overwrite rotated refresh tokens without disclosing them', () => {
    const current = structuredClone(legacy);
    current.connections[0].refreshToken = 'sensitive-new-refresh-token';
    expect(() => assertMatchingMigratedFamily(current, legacy, 'family-1'))
      .toThrow(/Migration resume conflict for seller family/);
    try {
      assertMatchingMigratedFamily(current, legacy, 'family-1');
    } catch (error) {
      expect(String(error)).not.toContain('sensitive-new-refresh-token');
      expect(String(error)).not.toContain('sensitive-legacy-refresh-token');
      expect(String(error)).not.toContain('family-1');
      expect(String(error)).not.toContain('seller-1');
    }
  });

  it('refuses to overwrite a changed primary seller selection', () => {
    const source: SellerConnectionFamily = {
      connections: [
        ...legacy.connections,
        { ...legacy.connections[0], sellerId: 'seller-2', isPrimary: false }
      ]
    };
    const current = structuredClone(source);
    current.connections[0].isPrimary = false;
    current.connections[1].isPrimary = true;
    expect(() => assertMatchingMigratedFamily(current, source, 'family-2'))
      .toThrow(/Migration resume conflict/);
  });

  it('accepts identical client plans and rejects upgrades or later timestamps', () => {
    const source = { plan: 'free' as const, updatedAt: '2026-10-29T10:00:00.000Z' };
    const current = { plan: 'free' as const, updated_at: new Date(source.updatedAt) };
    expect(() => assertMatchingMigratedPlan(current, source, 'client-1')).not.toThrow();
    expect(() => assertMatchingMigratedPlan(
      { ...current, plan: 'paid' }, source, 'client-1'
    )).toThrow(/Migration resume conflict for client plan/);
    try {
      assertMatchingMigratedPlan({ ...current, plan: 'paid' }, source, 'client-1');
    } catch (error) {
      expect(String(error)).not.toContain('client-1');
    }
    expect(() => assertMatchingMigratedPlan(
      { ...current, updated_at: new Date('2026-10-29T11:00:00.000Z') },
      source, 'client-1'
    )).toThrow(/Migration resume conflict/);
  });
});
