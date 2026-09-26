import type { RiskLevel } from './types.js';

export interface ApprovalContext {
  risk: RiskLevel;
  approved?: boolean;
  dryRun?: boolean;
}

export class PolicyError extends Error {}

export function assertExecutionAllowed(ctx: ApprovalContext): void {
  if (ctx.dryRun) return;
  if (ctx.risk === 'read') return;
  if (!ctx.approved) throw new PolicyError(`Approval required for ${ctx.risk}`);
}
