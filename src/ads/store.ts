import { randomBytes } from 'node:crypto';
import { mkdir, readFile, rename, writeFile } from 'node:fs/promises';
import { dirname } from 'node:path';
import { AesGcmEnvelope } from '../security/encrypted-store.js';
import type { AdsRegion, AdsSession } from './context.js';

export interface PendingAdsLink {
  state: string;
  sellerId: string;
  region: AdsRegion;
  createdAt: number;
}

export interface AdsStore {
  getSeller(sellerId:string):Promise<AdsSession|undefined>;
  setSeller(session:AdsSession):Promise<void>;
  unlinkSeller(sellerId:string):Promise<void>;
  createPending(sellerId:string,region:AdsRegion):Promise<string>;
  takePending(state:string):Promise<PendingAdsLink|undefined>;
}

interface Snapshot {
  sellers: Record<string, AdsSession>;
  pending: Record<string, PendingAdsLink>;
}

const PENDING_TTL_MS = 10 * 60_000;

export class AdsSessionStore implements AdsStore {
  private state: Snapshot = { sellers: {}, pending: {} };
  private writeChain: Promise<void> = Promise.resolve();

  private constructor(
    private readonly filePath: string,
    private readonly envelope: AesGcmEnvelope
  ) {}

  static async open(filePath: string, key: Buffer): Promise<AdsSessionStore> {
    const store = new AdsSessionStore(filePath, new AesGcmEnvelope(key));
    await store.load();
    return store;
  }

  async getSeller(sellerId: string): Promise<AdsSession | undefined> {
    return this.state.sellers[sellerId];
  }

  async setSeller(session: AdsSession): Promise<void> {
    this.state.sellers[session.sellerId] = session;
    await this.flush();
  }

  async unlinkSeller(sellerId: string): Promise<void> {
    delete this.state.sellers[sellerId];
    await this.flush();
  }

  async createPending(sellerId: string, region: AdsRegion): Promise<string> {
    this.prune();
    const state = randomBytes(32).toString('base64url');
    this.state.pending[state] = {
      state,
      sellerId,
      region,
      createdAt: Date.now()
    };
    await this.flush();
    return state;
  }

  async takePending(state: string): Promise<PendingAdsLink | undefined> {
    this.prune();
    const pending = this.state.pending[state];
    if (!pending) return undefined;
    delete this.state.pending[state];
    await this.flush();
    return pending;
  }

  private prune(): void {
    const now = Date.now();
    for (const [state, pending] of Object.entries(this.state.pending)) {
      if (now - pending.createdAt > PENDING_TTL_MS) {
        delete this.state.pending[state];
      }
    }
  }

  private async load(): Promise<void> {
    try {
      const raw = await readFile(this.filePath, 'utf8');
      this.state = this.envelope.decrypt<Snapshot>(raw);
      this.prune();
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code !== 'ENOENT') throw error;
    }
  }

  private flush(): Promise<void> {
    this.writeChain = this.writeChain.then(async () => {
      await mkdir(dirname(this.filePath), { recursive: true });
      const temp = `${this.filePath}.tmp`;
      await writeFile(temp, this.envelope.encrypt(this.state), {
        encoding: 'utf8',
        mode: 0o600
      });
      await rename(temp, this.filePath);
    });
    return this.writeChain;
  }
}
