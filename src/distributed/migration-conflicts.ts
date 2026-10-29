import type { SellerConnectionFamily } from '../auth/seller-connections.js';
import type { ClientPlan } from '../remote/client-plans.js';

/**
 * Resume must never overwrite a token rotation, primary seller change or plan
 * update made after the legacy snapshot. Only an exact previously-imported
 * record is safe to skip. Error messages deliberately exclude secret values.
 */
export function assertMatchingMigratedFamily(
  existing: SellerConnectionFamily,
  legacy: SellerConnectionFamily,
  familyId: string
): void {
  if (JSON.stringify(existing) !== JSON.stringify(legacy)) {
    throw new Error(`Migration resume conflict for seller family ${familyId}; destination differs from legacy snapshot`);
  }
}

export function assertMatchingMigratedPlan(
  existing: { plan: ClientPlan; updated_at: Date },
  legacy: { plan: ClientPlan; updatedAt: string },
  clientId: string
): void {
  if (existing.plan !== legacy.plan ||
      existing.updated_at.getTime() !== new Date(legacy.updatedAt).getTime()) {
    throw new Error(`Migration resume conflict for client plan ${clientId}; destination differs from legacy snapshot`);
  }
}
