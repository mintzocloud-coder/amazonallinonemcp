import { AsyncLocalStorage } from 'node:async_hooks';
import { mkdir, readFile, rename, rm, writeFile } from 'node:fs/promises';
import { randomUUID } from 'node:crypto';
import { dirname } from 'node:path';
import { AesGcmEnvelope } from '../security/encrypted-store.js';
import type { AmazonOAuthTokens } from './persistent-oauth-store.js';

/**
 * One connected Amazon seller account inside a login family.
 *
 * The refresh token is stored encrypted at rest via AesGcmEnvelope — the
 * store file must never contain it in plaintext.
 */
export interface SellerConnection {
  sellerId: string;
  label: string;
  marketplaceIds: string[];
  refreshToken: string;
  isPrimary: boolean;
  connectedAt: number;
  lastUsedAt: number;
}

export interface UpsertConnectionInput {
  sellerId: string;
  refreshToken: string;
  marketplaceIds: string[];
  label?: string;
}

export interface SellerConnectionFamily {
  connections: SellerConnection[];
}

/** Shared contract for file and transactional PostgreSQL implementations. */
export interface SellerConnectionRepository {
  getFamily(familyId: string): Promise<SellerConnectionFamily>;
  upsertConnection(familyId: string, input: UpsertConnectionInput): Promise<SellerConnection>;
  setPrimary(familyId: string, sellerId: string): Promise<SellerConnection[]>;
  touchLastUsed(familyId: string, sellerId: string): Promise<void>;
  findFamiliesBySellerId(sellerId: string): Promise<string[]>;
  findFamilyBySellerId(sellerId: string): Promise<string | undefined>;
}

/**
 * Per-request connection context, mirroring the withAmazonSession pattern.
 * Installed by the remote session handler before any tool runs so account
 * tools can read the caller's connections without touching tokens.
 */
export interface SellerConnectionContextValue {
  familyId: string;
  connections: SellerConnection[];
  primarySellerId?: string;
  store: SellerConnectionRepository;
}

const storage = new AsyncLocalStorage<SellerConnectionContextValue>();

export function withSellerConnections<T>(
  value: SellerConnectionContextValue,
  fn: () => T
): T {
  return storage.run(value, fn);
}

export function getSellerConnections(): SellerConnectionContextValue | undefined {
  return storage.getStore();
}

export function requireSellerConnections(): SellerConnectionContextValue {
  const value = storage.getStore();
  if (!value) throw new Error('No seller connection context');
  return value;
}

/**
 * Pure per-request seller selection used by the remote session handler.
 *
 * - requestedSellerId provided: it MUST be one of the family's connections,
 *   otherwise a hard error naming the valid sellerIds (never tokens).
 * - requestedSellerId omitted: the primary connection, else the first one.
 */
export function selectSellerConnection(
  connections: SellerConnection[],
  requestedSellerId?: string
): SellerConnection {
  if (requestedSellerId) {
    const found = connections.find(c => c.sellerId === requestedSellerId);
    if (!found) {
      const valid = connections.map(c => c.sellerId);
      throw new Error(
        `Unknown sellerId "${requestedSellerId}" for this login. ` +
        (valid.length
          ? `Connected sellers: ${valid.join(', ')}.`
          : 'No seller accounts are connected yet.') +
        ' Pass one of the connected sellerIds or omit sellerId to use the primary account.'
      );
    }
    return found;
  }
  const primary = connections.find(c => c.isPrimary);
  if (primary) return primary;
  if (connections.length) return connections[0];
  throw new Error('No seller accounts are connected for this login.');
}

function sanitizeLabel(label: string | undefined, sellerId: string): string {
  const cleaned = (label ?? '').replace(/[\u0000-\u001f\u007f]/g, '').trim().slice(0, 80);
  return cleaned || `Seller ${sellerId}`;
}

interface Snapshot {
  families: Record<string, SellerConnectionFamily>;
}

const EMPTY: Snapshot = { families: {} };

/**
 * Encrypted file-backed store of seller connections keyed by session
 * family id. File-only by design (see docs/ARCHITECTURE.md): the same
 * envelope pattern as the OAuth and Ads stores keeps refresh tokens
 * encrypted at rest.
 */
export class SellerConnectionStore {
  private state: Snapshot = structuredClone(EMPTY);
  private writeChain: Promise<void> = Promise.resolve();

  private constructor(
    private readonly filePath: string,
    private readonly envelope: AesGcmEnvelope
  ) {}

  static async open(filePath: string, envelope: AesGcmEnvelope): Promise<SellerConnectionStore> {
    const store = new SellerConnectionStore(filePath, envelope);
    await store.load();
    return store;
  }

  async getFamily(familyId: string): Promise<SellerConnectionFamily> {
    await this.writeChain;
    const family = this.state.families[familyId];
    return { connections: (family?.connections ?? []).map(c => ({ ...c })) };
  }

  async upsertConnection(familyId: string, input: UpsertConnectionInput): Promise<SellerConnection> {
    return this.mutate(() => {
      const now = Date.now();
      let family = this.state.families[familyId];
      if (!family) {
        family = { connections: [] };
        this.state.families[familyId] = family;
      }
      const existing = family.connections.find(c => c.sellerId === input.sellerId);
      if (existing) {
        existing.refreshToken = input.refreshToken;
        existing.marketplaceIds = [...input.marketplaceIds];
        existing.label = sanitizeLabel(input.label ?? existing.label, input.sellerId);
        existing.lastUsedAt = now;
        return { ...existing, marketplaceIds: [...existing.marketplaceIds] };
      }
      const connection: SellerConnection = {
        sellerId: input.sellerId,
        label: sanitizeLabel(input.label, input.sellerId),
        marketplaceIds: [...input.marketplaceIds],
        refreshToken: input.refreshToken,
        isPrimary: family.connections.length === 0,
        connectedAt: now,
        lastUsedAt: now
      };
      family.connections.push(connection);
      return { ...connection, marketplaceIds: [...connection.marketplaceIds] };
    });
  }

  async setPrimary(familyId: string, sellerId: string): Promise<SellerConnection[]> {
    return this.mutate(() => {
      const family = this.state.families[familyId];
      const connections = family?.connections ?? [];
      const target = connections.find(c => c.sellerId === sellerId);
      if (!target) {
        const valid = connections.map(c => c.sellerId);
        throw new Error(
          `Unknown sellerId "${sellerId}" for this login. ` +
          (valid.length
            ? `Connected sellers: ${valid.join(', ')}.`
            : 'No seller accounts are connected yet.')
        );
      }
      for (const c of connections) c.isPrimary = c === target;
      return connections.map(c => ({ ...c, marketplaceIds: [...c.marketplaceIds] }));
    });
  }

  async touchLastUsed(familyId: string, sellerId: string): Promise<void> {
    await this.mutate(() => {
      const connection = this.state.families[familyId]?.connections.find(
        c => c.sellerId === sellerId
      );
      if (connection) connection.lastUsedAt = Date.now();
    });
  }

  /**
   * Best-effort recovery: find the family that holds a seller, used when a
   * pre-feature bearer lineage (no familyId on its records) rotates. First
   * match wins; ambiguous only if the same seller was connected under two
   * separate logins.
   */
  async findFamilyBySellerId(sellerId: string): Promise<string | undefined> {
    const matches = await this.findFamiliesBySellerId(sellerId);
    return matches[0];
  }

  /**
   * All session families that hold a seller. Unlike findFamilyBySellerId
   * this never silently picks a winner: callers (e.g. refresh-token family
   * recovery in oauth-provider) must only reattach to an unambiguous
   * single match and mint a fresh family on zero or 2+ matches, so a
   * seller authorized under two logins can never be refreshed into the
   * other login's family.
   */
  async findFamiliesBySellerId(sellerId: string): Promise<string[]> {
    await this.writeChain;
    const matches: string[] = [];
    for (const [familyId, family] of Object.entries(this.state.families)) {
      if (family.connections.some(c => c.sellerId === sellerId)) matches.push(familyId);
    }
    return matches;
  }

  private async load(): Promise<void> {
    try {
      const encrypted = await readFile(this.filePath, 'utf8');
      this.state = this.envelope.decrypt<Snapshot>(encrypted);
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code !== 'ENOENT') throw error;
    }
  }

  /**
   * Serialize the entire mutation, not only the disk write. A failed write
   * must not leave an uncommitted seller token or primary-account change
   * visible to the next request. Later mutations can retry after recovery.
   */
  private mutate<T>(update: () => T): Promise<T> {
    const attempt = this.writeChain.then(async () => {
      const previous = structuredClone(this.state);
      try {
        const result = update();
        await this.persist();
        return result;
      } catch (error) {
        this.state = previous;
        throw error;
      }
    });
    this.writeChain = attempt.then(() => undefined, () => undefined);
    return attempt;
  }

  private async persist(): Promise<void> {
    await mkdir(dirname(this.filePath), { recursive: true });
    const temp = `${this.filePath}.${randomUUID()}.tmp`;
    try {
      await writeFile(temp, this.envelope.encrypt(this.state), {
        encoding: 'utf8', mode: 0o600
      });
      await rename(temp, this.filePath);
    } finally {
      await rm(temp, { force: true }).catch(() => undefined);
    }
  }
}

/**
 * Lazy migration for bearer lineages issued before multi-seller support:
 * the bearer-bound seller becomes the family's primary connection so the
 * connection list always reflects the login, even for legacy bearers.
 */
export async function ensureFamilyConnection(
  store: SellerConnectionRepository,
  familyId: string,
  tokens: AmazonOAuthTokens
): Promise<void> {
  const family = await store.getFamily(familyId);
  if (family.connections.length === 0 && tokens.sellerId && tokens.refreshToken) {
    await store.upsertConnection(familyId, {
      sellerId: tokens.sellerId,
      refreshToken: tokens.refreshToken,
      marketplaceIds: tokens.marketplaceIds ?? []
    });
  }
}

/** Public (token-free) view of a connection, safe to return from tools. */
export function publicConnectionView(connection: SellerConnection): {
  sellerId: string;
  label: string;
  marketplaceIds: string[];
  isPrimary: boolean;
} {
  return {
    sellerId: connection.sellerId,
    label: connection.label,
    marketplaceIds: [...connection.marketplaceIds],
    isPrimary: connection.isPrimary
  };
}
