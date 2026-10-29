import type { Pool, PoolClient } from 'pg';
import { AesGcmEnvelope } from '../security/encrypted-store.js';
import type {
  SellerConnection,
  SellerConnectionFamily,
  SellerConnectionRepository,
  UpsertConnectionInput
} from '../auth/seller-connections.js';
import type { ClientPlan } from '../remote/client-plans.js';

const CONNECTION_NAMESPACE = 'seller.connections';

function sanitizeLabel(label: string | undefined, sellerId: string): string {
  const cleaned = (label ?? '').replace(/[\u0000-\u001f\u007f]/g, '').trim().slice(0, 80);
  return cleaned || `Seller ${sellerId}`;
}

/**
 * Each family is one encrypted PostgreSQL row. A row lock serializes all
 * changes to that family across server instances, including token rotation
 * and primary selection. Never cache decrypted rows across requests.
 */
export class PostgresSellerConnectionStore implements SellerConnectionRepository {
  constructor(
    private readonly pool: Pool,
    private readonly envelope: AesGcmEnvelope
  ) {}

  async getFamily(familyId: string): Promise<SellerConnectionFamily> {
    const result = await this.pool.query<{ value: string }>(
      'SELECT value FROM amazon_mcp_kv WHERE namespace=$1 AND key=$2',
      [CONNECTION_NAMESPACE, familyId]
    );
    const raw = result.rows[0]?.value;
    return raw ? this.envelope.decrypt<SellerConnectionFamily>(raw) : { connections: [] };
  }

  private async mutate<T>(
    familyId: string,
    update: (family: SellerConnectionFamily) => T
  ): Promise<T> {
    const client: PoolClient = await this.pool.connect();
    try {
      await client.query('BEGIN');
      // Create the lockable row before selecting it. Concurrent first writers
      // wait on the unique constraint, then lock the winning committed row.
      await client.query(
        'INSERT INTO amazon_mcp_kv(namespace,key,value) VALUES($1,$2,$3) ' +
        'ON CONFLICT(namespace,key) DO NOTHING',
        [CONNECTION_NAMESPACE, familyId, this.envelope.encrypt({ connections: [] })]
      );
      const result = await client.query<{ value: string }>(
        'SELECT value FROM amazon_mcp_kv WHERE namespace=$1 AND key=$2 FOR UPDATE',
        [CONNECTION_NAMESPACE, familyId]
      );
      if (!result.rows[0]) throw new Error('Seller connection row missing after insert');
      const family = this.envelope.decrypt<SellerConnectionFamily>(result.rows[0].value);
      const value = update(family);
      await client.query(
        'UPDATE amazon_mcp_kv SET value=$3,updated_at=now() ' +
        'WHERE namespace=$1 AND key=$2',
        [CONNECTION_NAMESPACE, familyId, this.envelope.encrypt(family)]
      );
      await client.query('COMMIT');
      return value;
    } catch (error) {
      await client.query('ROLLBACK').catch(() => undefined);
      throw error;
    } finally {
      client.release();
    }
  }

  upsertConnection(familyId: string, input: UpsertConnectionInput): Promise<SellerConnection> {
    return this.mutate(familyId, family => {
      const now = Date.now();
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

  setPrimary(familyId: string, sellerId: string): Promise<SellerConnection[]> {
    return this.mutate(familyId, family => {
      const target = family.connections.find(c => c.sellerId === sellerId);
      if (!target) {
        throw new Error(`Unknown sellerId "${sellerId}" for this login. Connected sellers: ${family.connections.map(c => c.sellerId).join(', ')}.`);
      }
      for (const connection of family.connections) connection.isPrimary = connection === target;
      return family.connections.map(c => ({ ...c, marketplaceIds: [...c.marketplaceIds] }));
    });
  }

  async touchLastUsed(familyId: string, sellerId: string): Promise<void> {
    await this.mutate(familyId, family => {
      const connection = family.connections.find(c => c.sellerId === sellerId);
      if (connection) connection.lastUsedAt = Date.now();
    });
  }

  async findFamiliesBySellerId(sellerId: string): Promise<string[]> {
    // Legacy bearer recovery only. This decrypts family rows without exposing
    // seller IDs in a secondary index. Do not use on the hot request path.
    const result = await this.pool.query<{ key: string; value: string }>(
      'SELECT key,value FROM amazon_mcp_kv WHERE namespace=$1',
      [CONNECTION_NAMESPACE]
    );
    return result.rows
      .filter(row => this.envelope.decrypt<SellerConnectionFamily>(row.value)
        .connections.some(c => c.sellerId === sellerId))
      .map(row => row.key);
  }

  async findFamilyBySellerId(sellerId: string): Promise<string | undefined> {
    return (await this.findFamiliesBySellerId(sellerId))[0];
  }
}

/**
 * Plans and budgets are shared across replicas. The INSERT/UPSERT below
 * increments only while under the limit, atomically in PostgreSQL.
 */
export class PostgresClientPlanStore {
  constructor(private readonly pool: Pool) {}

  async getPlan(clientId: string): Promise<ClientPlan> {
    const result = await this.pool.query<{ plan: ClientPlan }>(
      'SELECT plan FROM amazon_mcp_client_plans WHERE client_id=$1',
      [clientId]
    );
    return result.rows[0]?.plan ?? 'paid'; // legacy grandfathering
  }

  async setPlan(clientId: string, plan: ClientPlan): Promise<void> {
    await this.pool.query(
      'INSERT INTO amazon_mcp_client_plans(client_id,plan) VALUES($1,$2) ' +
      'ON CONFLICT(client_id) DO UPDATE SET plan=EXCLUDED.plan,updated_at=now()',
      [clientId, plan]
    );
  }

  async noteRegistration(clientId: string): Promise<void> {
    await this.pool.query(
      "INSERT INTO amazon_mcp_client_plans(client_id,plan) VALUES($1,'free') " +
      'ON CONFLICT(client_id) DO NOTHING',
      [clientId]
    );
  }

  async countCall(
    clientId: string,
    dailyLimit = 50
  ): Promise<{ allowed: boolean; remaining: number; limit: number }> {
    if (!Number.isSafeInteger(dailyLimit) || dailyLimit < 1) {
      throw new Error('dailyLimit must be a positive integer');
    }
    const result = await this.pool.query<{ count: number }>(
      'INSERT INTO amazon_mcp_client_usage(client_id,day,count) ' +
      "VALUES($1,(now() AT TIME ZONE 'UTC')::date,1) " +
      'ON CONFLICT(client_id,day) DO UPDATE SET count=amazon_mcp_client_usage.count+1 ' +
      'WHERE amazon_mcp_client_usage.count<$2 RETURNING count',
      [clientId, dailyLimit]
    );
    const count = result.rows[0]?.count;
    return count === undefined
      ? { allowed: false, remaining: 0, limit: dailyLimit }
      : { allowed: true, remaining: Math.max(0, dailyLimit - count), limit: dailyLimit };
  }

  async listClients(): Promise<Array<{ clientId: string; plan: ClientPlan; updatedAt: string }>> {
    const result = await this.pool.query<{
      client_id: string; plan: ClientPlan; updated_at: Date
    }>('SELECT client_id,plan,updated_at FROM amazon_mcp_client_plans ORDER BY updated_at DESC');
    return result.rows.map(row => ({
      clientId: row.client_id,
      plan: row.plan,
      updatedAt: row.updated_at.toISOString()
    }));
  }
}
