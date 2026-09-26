import { mkdir, readFile, writeFile, rename } from 'node:fs/promises';
import { dirname } from 'node:path';
import { randomUUID } from 'node:crypto';
import { withFileMutex } from '../core/file-mutex.js';
import { sellerScopedPath } from '../core/seller-scope.js';

export interface BsrRankEntry {
  rank: number;
  classificationId?: string;
  displayGroupRank?: number;
  title?: string;
}

export interface FeaturedOfferEntry {
  price?: number;
  currencyCode?: string;
}

export interface CompetitorSnapshotData {
  bsrRanks: BsrRankEntry[];
  featuredOffer: FeaturedOfferEntry | null;
  offerCount: number | null;
  raw?: Record<string, unknown>;
}

export interface CompetitorSnapshot {
  id: string;
  asin: string;
  marketplaceId: string;
  capturedAt: string;
  data: CompetitorSnapshotData;
  source: 'manual' | 'scheduled';
}

export interface HistoryQuery {
  since?: string;
  until?: string;
  limit?: number;
}

export interface TrackedAsin {
  asin: string;
  marketplaceId: string;
  snapshotCount: number;
  firstCapturedAt?: string;
  lastCapturedAt?: string;
  sources: Array<'manual' | 'scheduled'>;
}

interface HistoryFile {
  snapshots: Record<string, CompetitorSnapshot[]>;
}

const MAX_SNAPSHOTS_PER_KEY = 5000;

function historyKey(marketplaceId: string, asin: string): string {
  return `${marketplaceId}:${asin.toUpperCase()}`;
}

/**
 * Tenant-scoped prospective competitor-data history.
 *
 * The sellerId is bound at construction from the authenticated session and is
 * NEVER accepted as tool input: snapshots for one seller can never be read
 * from or written to another seller's namespace. There is no cross-customer
 * data lake anywhere in this module (Aug 2026 AUP: quota pooling banned).
 */
export class CompetitorHistoryStore {
  private readonly filePath: string;

  constructor(sellerId: string, explicitPath?: string) {
    this.filePath = sellerScopedPath(
      explicitPath,
      'competitor-snapshots.json',
      sellerId
    );
  }

  /** Seller-scoped storage path, unique per tenant. */
  get path(): string {
    return this.filePath;
  }

  private async readFile(): Promise<HistoryFile> {
    try {
      const raw = await readFile(this.filePath, 'utf8');
      const parsed = JSON.parse(raw) as HistoryFile;
      if (!parsed || typeof parsed !== 'object' || !parsed.snapshots) {
        return { snapshots: {} };
      }
      return parsed;
    } catch {
      return { snapshots: {} };
    }
  }

  private async writeFile(state: HistoryFile): Promise<void> {
    await mkdir(dirname(this.filePath), { recursive: true });
    const tmp = `${this.filePath}.tmp`;
    await writeFile(tmp, JSON.stringify(state), 'utf8');
    await rename(tmp, this.filePath);
  }

  async record(
    input: Omit<CompetitorSnapshot, 'capturedAt' | 'id'> & { capturedAt?: string; id?: string }
  ): Promise<CompetitorSnapshot> {
    const snapshot: CompetitorSnapshot = {
      ...input,
      id: input.id ?? randomUUID(),
      asin: input.asin.toUpperCase(),
      capturedAt: input.capturedAt ?? new Date().toISOString()
    };
    return withFileMutex(this.filePath, async () => {
      const state = await this.readFile();
      const key = historyKey(snapshot.marketplaceId, snapshot.asin);
      const list = state.snapshots[key] ?? [];
      list.push(snapshot);
      state.snapshots[key] =
        list.length > MAX_SNAPSHOTS_PER_KEY
          ? list.slice(list.length - MAX_SNAPSHOTS_PER_KEY)
          : list;
      await this.writeFile(state);
      return snapshot;
    });
  }

  async history(
    asin: string,
    marketplaceId: string,
    query: HistoryQuery = {}
  ): Promise<CompetitorSnapshot[]> {
    const state = await this.readFile();
    const list = state.snapshots[historyKey(marketplaceId, asin)] ?? [];
    const since = query.since ? Date.parse(query.since) : NaN;
    const until = query.until ? Date.parse(query.until) : NaN;
    const filtered = list.filter(snapshot => {
      const t = Date.parse(snapshot.capturedAt);
      if (!Number.isNaN(since) && t < since) return false;
      if (!Number.isNaN(until) && t > until) return false;
      return true;
    });
    const limit = query.limit ?? 500;
    return filtered.slice(-Math.max(1, limit)).reverse();
  }

  async trackedAsins(marketplaceId?: string): Promise<TrackedAsin[]> {
    const state = await this.readFile();
    const out: TrackedAsin[] = [];
    for (const [key, list] of Object.entries(state.snapshots)) {
      const sep = key.indexOf(':');
      const keyMarketplace = key.slice(0, sep);
      const keyAsin = key.slice(sep + 1);
      if (marketplaceId && keyMarketplace !== marketplaceId) continue;
      if (list.length === 0) continue;
      out.push({
        asin: keyAsin,
        marketplaceId: keyMarketplace,
        snapshotCount: list.length,
        firstCapturedAt: list[0]?.capturedAt,
        lastCapturedAt: list[list.length - 1]?.capturedAt,
        sources: Array.from(new Set(list.map(s => s.source)))
      });
    }
    out.sort((a, b) => (b.lastCapturedAt ?? '').localeCompare(a.lastCapturedAt ?? ''));
    return out;
  }
}
