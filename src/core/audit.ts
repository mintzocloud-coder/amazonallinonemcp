import { createHash, randomUUID } from 'node:crypto';
import { appendFile, mkdir } from 'node:fs/promises';
import { dirname } from 'node:path';
import type { AuditRecord } from './types.js';

export interface AuditStore {
  append(record: AuditRecord): Promise<void>;
}

export class MemoryAuditStore implements AuditStore {
  readonly records: AuditRecord[] = [];
  async append(record: AuditRecord): Promise<void> { this.records.push(record); }
}

export class FileAuditStore implements AuditStore {
  constructor(private readonly filePath: string) {}

  async append(record: AuditRecord): Promise<void> {
    await mkdir(dirname(this.filePath), { recursive: true });
    await appendFile(
      this.filePath,
      JSON.stringify(record) + '\n',
      { encoding: 'utf8', mode: 0o600 }
    );
  }
}

export function digest(value: unknown): string {
  return createHash('sha256').update(JSON.stringify(value ?? null)).digest('hex');
}

export function newActionId(): string { return randomUUID(); }
