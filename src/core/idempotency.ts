import { appendFile, mkdir, readFile } from 'node:fs/promises';
import { dirname } from 'node:path';

export interface IdempotencyStore {
  get(key: string): Promise<unknown | undefined>;
  set(key: string, value: unknown): Promise<void>;
}

export class MemoryIdempotencyStore implements IdempotencyStore {
  private readonly values = new Map<string, unknown>();
  async get(key: string) { return this.values.get(key); }
  async set(key: string, value: unknown) { this.values.set(key, value); }
}

interface FileRecord {
  key: string;
  value: unknown;
  at: string;
}

export class FileIdempotencyStore implements IdempotencyStore {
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
  state: 'completed' | 'ambiguous';
  expiresAt: number;
  responseDigest?: string;
  error?: string;
}
