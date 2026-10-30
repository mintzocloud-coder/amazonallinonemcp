import type { SellerConnectionFamily } from '../auth/seller-connections.js';
import type { ClientPlan } from '../remote/client-plans.js';

export type LegacyConnections = {
  families: Record<string, SellerConnectionFamily>;
};

export type LegacyPlans = {
  plans: Record<string, { plan: ClientPlan; updatedAt: string }>;
  usage: Record<string, { day: string; count: number }>;
};

function isRecord(value: unknown): value is Record<string, unknown> {
  return value !== null && typeof value === 'object' && !Array.isArray(value);
}

function isNonemptyString(value: unknown): value is string {
  return typeof value === 'string' && value.trim().length > 0;
}

function isNonnegativeSafeInteger(value: unknown): value is number {
  return typeof value === 'number' && Number.isSafeInteger(value) && value >= 0;
}

function isUtcDay(value: unknown): value is string {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const parsed = new Date(value + 'T00:00:00.000Z');
  return Number.isFinite(parsed.getTime()) &&
    parsed.toISOString().slice(0, 10) === value;
}

/**
 * Validate *all* legacy tenant records before beginning any destination
 * transaction. JSON decoding and TypeScript casts are not runtime validation.
 * A malformed snapshot must fail closed, not silently import broken refresh
 * tokens, seller selection, plan grants or free-tier usage.
 *
 * Error messages deliberately contain neither identifiers nor credentials.
 */
export function validateLegacyTenantSnapshots(
  connections: unknown,
  plans: unknown
): { connections: LegacyConnections; plans: LegacyPlans } {
  if (!isRecord(connections) || !isRecord(connections.families)) {
    throw new Error('Invalid legacy connection snapshot');
  }
  for (const [familyId, family] of Object.entries(connections.families)) {
    if (!isNonemptyString(familyId) || !isRecord(family) ||
        !Array.isArray(family.connections)) {
      throw new Error('Invalid legacy seller family');
    }
    const sellers = new Set<string>();
    let primaryCount = 0;
    for (const connection of family.connections) {
      if (!isRecord(connection) ||
          !isNonemptyString(connection.sellerId) ||
          !isNonemptyString(connection.refreshToken) ||
          typeof connection.label !== 'string' ||
          !Array.isArray(connection.marketplaceIds) ||
          !connection.marketplaceIds.every(isNonemptyString) ||
          typeof connection.isPrimary !== 'boolean' ||
          !isNonnegativeSafeInteger(connection.connectedAt) ||
          !isNonnegativeSafeInteger(connection.lastUsedAt) ||
          sellers.has(connection.sellerId)) {
        throw new Error('Invalid or duplicate legacy seller connection');
      }
      sellers.add(connection.sellerId);
      if (connection.isPrimary) primaryCount++;
    }
    if (family.connections.length && primaryCount !== 1) {
      throw new Error('Legacy family must have exactly one primary seller');
    }
  }

  if (!isRecord(plans) || !isRecord(plans.plans) || !isRecord(plans.usage)) {
    throw new Error('Invalid legacy plan snapshot');
  }
  for (const [clientId, record] of Object.entries(plans.plans)) {
    if (!isNonemptyString(clientId) || !isRecord(record) ||
        (record.plan !== 'free' && record.plan !== 'paid') ||
        typeof record.updatedAt !== 'string' ||
        !Number.isFinite(Date.parse(record.updatedAt))) {
      throw new Error('Invalid legacy client plan');
    }
  }
  for (const [clientId, record] of Object.entries(plans.usage)) {
    if (!isNonemptyString(clientId) || !isRecord(record) ||
        !isUtcDay(record.day) ||
        !isNonnegativeSafeInteger(record.count)) {
      throw new Error('Invalid legacy client usage');
    }
  }

  return {
    connections: connections as LegacyConnections,
    plans: plans as LegacyPlans
  };
}
