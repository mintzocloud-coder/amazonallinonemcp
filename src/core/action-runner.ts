import { digest, newActionId, type AuditStore } from './audit.js';
import type { IdempotencyStore } from './idempotency.js';
import { assertExecutionAllowed } from './policy.js';
import type { OperationDescriptor } from './types.js';

export class ActionRunner {
  constructor(
    private readonly audit: AuditStore,
    private readonly idempotency: IdempotencyStore
  ) {}

  async run<T>(args: {
    operation: OperationDescriptor;
    sellerId: string;
    marketplaceId?: string;
    request: unknown;
    approved?: boolean;
    dryRun?: boolean;
    idempotencyKey?: string;
    execute: () => Promise<T>;
    verify?: (result: T) => Promise<boolean>;
  }): Promise<T> {
    const actionId = newActionId();
    assertExecutionAllowed({ risk: args.operation.risk, approved: args.approved, dryRun: args.dryRun });

    if (args.idempotencyKey) {
      const existing = await this.idempotency.get(args.idempotencyKey);
      if (existing !== undefined) return existing as T;
    }

    await this.audit.append({
      actionId,
      operationId: args.operation.id,
      sellerId: args.sellerId,
      marketplaceId: args.marketplaceId,
      risk: args.operation.risk,
      status: 'planned',
      at: new Date().toISOString(),
      requestDigest: digest(args.request)
    });

    try {
      const result = await args.execute();
      await this.audit.append({
        actionId,
        operationId: args.operation.id,
        sellerId: args.sellerId,
        marketplaceId: args.marketplaceId,
        risk: args.operation.risk,
        status: 'executed',
        at: new Date().toISOString(),
        responseDigest: digest(result)
      });

      if (args.verify) {
        const ok = await args.verify(result);
        if (!ok) throw new Error('Postcondition verification failed');
      }

      if (args.idempotencyKey) await this.idempotency.set(args.idempotencyKey, result);
      // An accepted/executed mutation is not necessarily verified. Only
      // record authoritative postcondition evidence when a verifier ran.
      if (args.verify) {
        await this.audit.append({
          actionId,
          operationId: args.operation.id,
          sellerId: args.sellerId,
          marketplaceId: args.marketplaceId,
          risk: args.operation.risk,
          status: 'verified',
          at: new Date().toISOString()
        });
      }
      return result;
    } catch (error) {
      await this.audit.append({
        actionId,
        operationId: args.operation.id,
        sellerId: args.sellerId,
        marketplaceId: args.marketplaceId,
        risk: args.operation.risk,
        status: 'failed',
        at: new Date().toISOString(),
        error: error instanceof Error ? error.message : String(error)
      });
      throw error;
    }
  }
}
