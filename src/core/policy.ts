import type { RiskLevel } from './types.js';
import { currentApprovalGrant } from '../security/approval.js';

export interface ApprovalContext {
  risk: RiskLevel;
  approved?: boolean;
  dryRun?: boolean;
}

export class PolicyError extends Error {}

export function assertExecutionAllowed(ctx: ApprovalContext): void {
  if (ctx.dryRun) return;
  if (ctx.risk === 'read') return;

  const mode = process.env.APPROVAL_MODE || 'runtime';
  if (mode === 'legacy-boolean') {
    if (ctx.approved) return;
    throw new PolicyError(`Approval required for ${ctx.risk}`);
  }

  const grant = currentApprovalGrant();
  if (!grant) {
    throw new PolicyError(
      `Runtime owner approval required for ${ctx.risk}; boolean approved flags are ignored in APPROVAL_MODE=${mode}`
    );
  }
}
