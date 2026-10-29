import { AsyncLocalStorage } from 'node:async_hooks';
import { createHmac, randomUUID, timingSafeEqual } from 'node:crypto';
import { mkdir, readFile, rename, writeFile } from 'node:fs/promises';
import { dirname } from 'node:path';

export interface ApprovalGrant {
  approvalId: string;
  toolName: string;
  sellerId: string;
  scopeId?: string;
  marketplaceId?: string;
  expiresAt: number;
}

interface ApprovalPayload {
  jti: string;
  toolName: string;
  sellerId: string;
  scopeId?: string;
  iat: number;
  exp: number;
}

interface ReplaySnapshot {
  used: Record<string, number>;
}

const approvalContext = new AsyncLocalStorage<ApprovalGrant>();

export function withApprovalGrant<T>(grant: ApprovalGrant, fn: () => T): T {
  return approvalContext.run(grant, fn);
}

export function currentApprovalGrant(): ApprovalGrant | undefined {
  return approvalContext.getStore();
}

export interface ApprovalReplayStore {
  consume(jti:string,exp:number):Promise<void>;
}

export class FileApprovalReplayStore implements ApprovalReplayStore {
  private state: ReplaySnapshot = { used: {} };
  private writeChain: Promise<void> = Promise.resolve();
  // Shared in-flight load (audit C-3, 2026-09-28): concurrent consume() calls
  // share a single file read. Previously `loaded=true` was set BEFORE the
  // awaited readFile, so a second caller proceeded with empty in-memory state
  // and had its entry wiped when the first read completed.
  private loadPromise?: Promise<void>;
  // In-process mutex for consume(): serializes check-then-set so two
  // concurrent consumes of the same token cannot both succeed (replay).
  // Multi-instance deployments should use RedisApprovalReplayStore (SET NX).
  private consumeChain: Promise<void> = Promise.resolve();

  constructor(private readonly filePath: string) {}

  async consume(jti: string, exp: number): Promise<void> {
    const run = this.consumeChain.then(() => this.consumeInner(jti, exp));
    // Keep the chain usable for later callers even if this call rejects.
    this.consumeChain = run.then(
      () => undefined,
      () => undefined
    );
    return run;
  }

  private async consumeInner(jti: string, exp: number): Promise<void> {
    await this.load();
    this.prune();
    if (this.state.used[jti]) throw new Error('Approval token already used');
    this.state.used[jti] = exp;
    try {
      await this.flush();
    } catch (error) {
      // A failed rename cannot have committed the new replay snapshot.
      // Allow a retry once the storage fault is repaired, without weakening
      // replay protection for successfully persisted approvals.
      delete this.state.used[jti];
      throw error;
    }
  }

  private load(): Promise<void> {
    if (!this.loadPromise) {
      this.loadPromise = this.readState().catch((error) => {
        // Don't poison the store: a failed read is retried by the next call.
        this.loadPromise = undefined;
        throw error;
      });
    }
    return this.loadPromise;
  }

  private async readState(): Promise<void> {
    try {
      const raw = await readFile(this.filePath, 'utf8');
      this.state = JSON.parse(raw) as ReplaySnapshot;
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code !== 'ENOENT') throw error;
    }
  }

  private prune(): void {
    const now = Math.floor(Date.now() / 1000);
    for (const [jti, exp] of Object.entries(this.state.used)) {
      if (exp <= now) delete this.state.used[jti];
    }
  }

  private flush(): Promise<void> {
    const write = this.writeChain.then(async () => {
      await mkdir(dirname(this.filePath), { recursive: true });
      const temp = `${this.filePath}.tmp`;
      await writeFile(temp, JSON.stringify(this.state), { encoding: 'utf8', mode: 0o600 });
      await rename(temp, this.filePath);
    });
    // Keep the serialization queue usable after a transient disk error.
    // Return the original rejection to the caller so the grant fails closed.
    this.writeChain = write.then(() => undefined, () => undefined);
    return write;
  }
}

export class ApprovalAuthority {
  private readonly replay: ApprovalReplayStore;

  constructor(
    private readonly secret: Buffer,
    replay: string|ApprovalReplayStore
  ) {
    if (secret.length < 32) throw new Error('OWNER_APPROVAL_SECRET must be at least 32 bytes');
    this.replay=typeof replay==='string'
      ? new FileApprovalReplayStore(replay)
      : replay;
  }

  issue(input: {
    toolName: string;
    sellerId: string;
    scopeId?: string;
    marketplaceId?: string;
    expiresInSeconds?: number;
  }): { token: string; grant: ApprovalGrant } {
    const now = Math.floor(Date.now() / 1000);
    const ttl = Math.min(Math.max(input.expiresInSeconds ?? 300, 30), 900);
    const payload: ApprovalPayload = {
      jti: randomUUID(),
      toolName: input.toolName,
      sellerId: input.sellerId,
      scopeId: input.scopeId ?? input.marketplaceId,
      iat: now,
      exp: now + ttl
    };
    const encoded = Buffer.from(JSON.stringify(payload)).toString('base64url');
    const signature = this.sign(encoded);
    return {
      token: `${encoded}.${signature}`,
      grant: this.toGrant(payload)
    };
  }

  async verifyAndConsume(
    token: string,
    expected: {
      toolName: string;
      sellerId: string;
      scopeId?: string;
      marketplaceId?: string;
    }
  ): Promise<ApprovalGrant> {
    const [encoded, signature, extra] = token.split('.');
    if (!encoded || !signature || extra) throw new Error('Malformed approval token');

    const expectedSignature = this.sign(encoded);
    const a = Buffer.from(signature, 'base64url');
    const b = Buffer.from(expectedSignature, 'base64url');
    if (a.length !== b.length || !timingSafeEqual(a, b)) throw new Error('Invalid approval signature');

    const payload = JSON.parse(Buffer.from(encoded, 'base64url').toString('utf8')) as ApprovalPayload;
    const now = Math.floor(Date.now() / 1000);
    if (payload.exp <= now) throw new Error('Approval token expired');
    if (payload.toolName !== expected.toolName) throw new Error('Approval tool scope mismatch');
    if (payload.sellerId !== expected.sellerId) throw new Error('Approval seller scope mismatch');

    const expectedScope = expected.scopeId ?? expected.marketplaceId;
    // A missing scope must never act as a wildcard for a scoped mutation.
    // Reject old scope-less grants even if they were signed before the admin
    // endpoint began requiring scopeId for all newly issued approvals.
    if (!payload.scopeId || !expectedScope || payload.scopeId !== expectedScope) {
      throw new Error('Approval resource scope mismatch');
    }

    await this.replay.consume(payload.jti, payload.exp);
    return this.toGrant(payload);
  }

  private sign(encodedPayload: string): string {
    return createHmac('sha256', this.secret).update(encodedPayload).digest('base64url');
  }

  private toGrant(payload: ApprovalPayload): ApprovalGrant {
    return {
      approvalId: payload.jti,
      toolName: payload.toolName,
      sellerId: payload.sellerId,
      scopeId: payload.scopeId,
      marketplaceId: payload.scopeId,
      expiresAt: payload.exp
    };
  }
}

export function decodeApprovalSecret(raw: string): Buffer {
  if (/^[0-9a-f]{64,}$/i.test(raw) && raw.length % 2 === 0) return Buffer.from(raw, 'hex');
  const decoded = Buffer.from(raw, 'base64');
  if (decoded.length >= 32) return decoded;
  throw new Error('OWNER_APPROVAL_SECRET must decode to at least 32 bytes');
}
