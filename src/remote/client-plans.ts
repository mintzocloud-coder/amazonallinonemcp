import { readFile, writeFile, mkdir } from 'node:fs/promises';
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
    try {
      const raw = await readFile(this.filePath, 'utf8');
      const parsed = JSON.parse(raw) as Partial<Snapshot>;
      this.state = {
        plans: parsed.plans ?? {},
        usage: parsed.usage ?? {}
      };
    } catch {
      this.state = structuredClone(EMPTY);
    }
  }

  private flush(): Promise<void> {
    // Same poisoned-chain guard as the oauth store: a failed write must
    // never wedge later writes.
    const write = async (): Promise<void> => {
      await mkdir(dirname(this.filePath), { recursive: true });
      await writeFile(this.filePath, JSON.stringify(this.state), 'utf8');
    };
    this.writeChain = this.writeChain.then(write, write);
    return this.writeChain;
  }

  /** Plan for a client. Unknown clients (pre-plan era) default to 'paid'. */
  async getPlan(clientId: string): Promise<ClientPlan> {
    return this.state.plans[clientId]?.plan ?? 'paid';
  }

  async setPlan(clientId: string, plan: ClientPlan): Promise<void> {
    this.state.plans[clientId] = { plan, updatedAt: new Date().toISOString() };
    await this.flush();
  }

  /** Stamp a freshly registered client as 'free' (no-op if already set). */
  async noteRegistration(clientId: string): Promise<void> {
    if (!this.state.plans[clientId]) {
      await this.setPlan(clientId, 'free');
    }
  }

  /**
   * Count one tool call against the free-tier daily budget.
   * Returns whether the call is allowed plus remaining budget.
   */
  async countCall(
    clientId: string,
    dailyLimit: number = FREE_TIER_DAILY_CALL_LIMIT
  ): Promise<{ allowed: boolean; remaining: number; limit: number }> {
    const day = todayUtc();
    const record = this.state.usage[clientId];
    const current = record && record.day === day ? record.count : 0;
    if (current >= dailyLimit) {
      return { allowed: false, remaining: 0, limit: dailyLimit };
    }
    this.state.usage[clientId] = { day, count: current + 1 };
    await this.flush();
    return { allowed: true, remaining: dailyLimit - (current + 1), limit: dailyLimit };
  }

  /** Admin view: every known client and its plan (no secrets). */
  listClients(): Array<{ clientId: string; plan: ClientPlan; updatedAt: string }> {
    return Object.entries(this.state.plans).map(([clientId, record]) => ({
      clientId,
      plan: record.plan,
      updatedAt: record.updatedAt
    }));
  }
}
