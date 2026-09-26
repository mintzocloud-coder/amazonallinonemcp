import { createHash, randomUUID } from 'node:crypto';
import type { AuditRecord } from './types.js';

export interface AuditStore {
  append(record: AuditRecord): Promise<void>;
}

export class MemoryAuditStore implements AuditStore {
  readonly records: AuditRecord[] = [];
  async append(record: AuditRecord): Promise<void> { this.records.push(record); }
}

export function digest(value: unknown): string {
  return createHash('sha256').update(JSON.stringify(value ?? null)).digest('hex');
}

export function newActionId(): string { return randomUUID(); }
