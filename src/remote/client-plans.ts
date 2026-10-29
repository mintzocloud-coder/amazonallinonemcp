import { randomUUID } from 'node:crypto';
import { readFile, writeFile, mkdir, rename, rm } from 'node:fs/promises';
import { dirname } from 'node:path';

/**
 * ZonPilot freemium plan store.
 *
 * Maps OAuth client_id -> 'free' | 'paid' plus a per-day tool-call counter
 * for the free tier. File-backed JSON (no secrets inside: only client ids,
 * plan labels and counters — tokens live in the encrypted oauth store).
 *
 * Grandfathering: a client with no plan record is treated as 'paid', so
 * clients registered before plans existed keep full access. New
 * registrations are stamped 'free' via noteRegistration() (wired by
 * wrapping the oauth store's registerClient in remote/server.ts).
 */
export type ClientPlan = 'free' | 'paid';

export const FREE_TIER_DAILY_CALL_LIMIT = 50;

interface PlanRecord {
  plan: ClientPlan;
  updatedAt: string;
}

interface UsageRecord {
  day: string; // YYYY-MM-DD (UTC)
  count: number;
}

interface Snapshot {
  plans: Record<string, PlanRecord>;
  usage: Record<string, UsageRecord>;
}

const EMPTY: Snapshot = { plans: {}, usage: {} };

function todayUtc(): string {
  return new Date().toISOString().slice(0, 10);
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return value !== null && typeof value === 'object' && !Array.isArray(value);
}

function parseSnapshot(raw: string): Snapshot {
  const parsed: unknown = JSON.parse(raw);
  if (!isRecord(parsed) || !isRecord(parsed.plans) || !isRecord(parsed.usage)) {
    throw new Error('Invalid client plan store snapshot');
  }
  for (const record of Object.values(parsed.plans)) {
    if (!isRecord(record) ||
        (record.plan !== 'free' && record.plan !== 'paid') ||
        typeof record.updatedAt !== 'string' ||
        !Number.isFinite(Date.parse(record.updatedAt))) {
      throw new Error('Invalid client plan record');
    }
  }
  for (const record of Object.values(parsed.usage)) {
    if (!isRecord(record) ||
        typeof record.day !== 'string' ||
        !/^\d{4}-\d{2}-\d{2}$/.test(record.day) ||
        !Number.isSafeInteger(record.count) || (record.count as number) < 0) {
      throw new Error('Invalid client plan usage record');
    }
  }
  return parsed as unknown as Snapshot;
}

export class ClientPlanStore {
  private state: Snapshot = structuredClone(EMPTY);
  private writeChain: Promise<void> = Promise.resolve();

  private constructor(private readonly filePath: string) {}

  static async open(filePath: string): Promise<ClientPlanStore> {
    const store = new ClientPlanStore(filePath);
    await store.load();
    return store;
  }

  private async load(): Promise<void> {
    let raw: string;
    try {
      raw = await readFile(this.filePath, 'utf8');
    } catch (error) {
      // A missing file is a new installation. A corrupt/unreadable existing
      // file must stop startup, not silently grant every client 'paid'.
      if ((error as NodeJS.ErrnoException).code === 'ENOENT') {
        this.state = structuredClone(EMPTY);
        return;
      }
      throw error;
    }
    this.state = parseSnapshot(raw);
  }

  private async persist(next: Snapshot): Promise<void> {
    await mkdir(dirname(this.filePath), { recursive: true });
    const tempPath = this.filePath + '.' + randomUUID() + '.tmp';
    try {
      await writeFile(tempPath, JSON.stringify(next), { encoding: 'utf8', flag: 'wx' });
      await rename(tempPath, this.filePath);
    } finally {
      await rm(tempPath, { force: true }).catch(() => undefined);
    }
  }

  /**
   * Serialize the full read-modify-write cycle. Publish new state only after
   * the atomic file replacement succeeds; a failed write cannot consume a
   * free-tier call, upgrade a plan or poison subsequent operations.
   */
  private mutate<T>(
    apply: (next: Snapshot) => { result: T; changed: boolean }
  ): Promise<T> {
    const operation = this.writeChain.then(async () => {
      const next = structuredClone(this.state);
      const { result, changed } = apply(next);
      if (changed) {
        await this.persist(next);
        this.state = next;
      }
      return result;
    });
    this.writeChain = operation.then(() => undefined, () => undefined);
    return operation;
  }

  /** Plan for a client. Unknown clients (pre-plan era) default to 'paid'. */
  async getPlan(clientId: string): Promise<ClientPlan> {
    await this.writeChain;
    return this.state.plans[clientId]?.plan ?? 'paid';
  }

  async setPlan(clientId: string, plan: ClientPlan): Promise<void> {
    if (plan !== 'free' && plan !== 'paid') throw new Error('Invalid client plan');
    await this.mutate(next => {
      next.plans[clientId] = { plan, updatedAt: new Date().toISOString() };
      return { result: undefined, changed: true };
    });
  }

  /** Stamp a freshly registered client as 'free' (no-op if already set). */
  async noteRegistration(clientId: string): Promise<void> {
    await this.mutate(next => {
      if (next.plans[clientId]) return { result: undefined, changed: false };
      next.plans[clientId] = { plan: 'free', updatedAt: new Date().toISOString() };
      return { result: undefined, changed: true };
    });
  }

  /**
   * Count one tool call against the free-tier daily budget.
   * Returns whether the call is allowed plus remaining budget.
   */
  async countCall(
    clientId: string,
    dailyLimit: number = FREE_TIER_DAILY_CALL_LIMIT
  ): Promise<{ allowed: boolean; remaining: number; limit: number }> {
    return this.mutate<{ allowed: boolean; remaining: number; limit: number }>(next => {
      const day = todayUtc();
      const record = next.usage[clientId];
      const current = record && record.day === day ? record.count : 0;
      if (current >= dailyLimit) {
        return {
          result: { allowed: false, remaining: 0, limit: dailyLimit },
          changed: false
        };
      }
      next.usage[clientId] = { day, count: current + 1 };
      return {
        result: { allowed: true, remaining: dailyLimit - current - 1, limit: dailyLimit },
        changed: true
      };
    });
  }

  /** Admin view: every known client and its committed plan (no secrets). */
  listClients(): Array<{ clientId: string; plan: ClientPlan; updatedAt: string }> {
    return Object.entries(this.state.plans).map(([clientId, record]) => ({
      clientId,
      plan: record.plan,
      updatedAt: record.updatedAt
    }));
  }
}
