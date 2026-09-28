import { appendFile, mkdir, readFile } from 'node:fs/promises';
import { dirname } from 'node:path';

export interface IdempotencyStore {
  get(key: string): Promise<unknown | undefined>;
  set(key: string, value: unknown): Promise<void>;
  reserve?(key:string,value:unknown):Promise<boolean>;
  delete?(key:string):Promise<void>;
}

export class MemoryIdempotencyStore implements IdempotencyStore {
  private readonly values = new Map<string, unknown>();
  async get(key: string) { return this.values.get(key); }
  async set(key: string, value: unknown) { this.values.set(key, value); }
  async reserve(key:string,value:unknown):Promise<boolean> {
    const current=this.values.get(key) as {expiresAt?:number}|undefined;
    if(current && (current.expiresAt??Infinity)>Date.now())return false;
    this.values.set(key,value);
    return true;
  }
  async delete(key:string):Promise<void> {
    this.values.delete(key);
  }
}

interface FileRecord {
  key: string;
  value: unknown;
  at: string;
}

export class FileIdempotencyStore implements IdempotencyStore {
  // In-process mutex (audit H-2, 2026-09-28): reserve() was check-then-set
  // with awaits between get() and set(), so two concurrent reserves of the
  // same key could both succeed -> duplicate mutation (e.g. double bid
  // update). Serializing reserve() makes check-then-set atomic in-process.
  // Multi-instance deployments should use RedisIdempotencyStore (SET NX).
  private reserveChain: Promise<void> = Promise.resolve();

  constructor(private readonly filePath: string) {}

  async get(key: string): Promise<unknown | undefined> {
    let raw: string;
    try {
      raw = await readFile(this.filePath, 'utf8');
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code === 'ENOENT') return undefined;
      throw error;
    }

    const lines = raw.split('\n').filter(Boolean);
    for (let index = lines.length - 1; index >= 0; index--) {
      try {
        const record = JSON.parse(lines[index]) as FileRecord;
        if (record.key === key) return record.value;
      } catch {
        // Ignore malformed/truncated historical lines.
      }
    }
    return undefined;
  }

  async reserve(key:string,value:unknown):Promise<boolean> {
    const run = this.reserveChain.then(() => this.reserveInner(key, value));
    // Keep the chain usable for later callers even if this call rejects.
    this.reserveChain = run.then(
      () => undefined,
      () => undefined
    );
    return run;
  }

  private async reserveInner(key:string,value:unknown):Promise<boolean> {
    const current=await this.get(key) as {expiresAt?:number}|undefined;
    if(current && (current.expiresAt??Infinity)>Date.now())return false;
    await this.set(key,value);
    return true;
  }

  async delete(key:string):Promise<void> {
    await this.set(key,undefined);
  }

  async set(key: string, value: unknown): Promise<void> {
    await mkdir(dirname(this.filePath), { recursive: true });
    const record: FileRecord = {
      key,
      value,
      at: new Date().toISOString()
    };
    await appendFile(
      this.filePath,
      JSON.stringify(record) + '\n',
      { encoding: 'utf8', mode: 0o600 }
    );
  }
}

export interface MutationIdempotencyRecord {
  state: 'inflight' | 'completed' | 'ambiguous';
  expiresAt: number;
  responseDigest?: string;
  error?: string;
}
