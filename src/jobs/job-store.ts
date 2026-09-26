import { randomUUID } from 'node:crypto';

export type JobStatus = 'queued' | 'running' | 'succeeded' | 'failed';

export interface Job<T = unknown> {
  id: string;
  kind: string;
  status: JobStatus;
  input: unknown;
  result?: T;
  error?: string;
  createdAt: string;
  updatedAt: string;
}

export interface JobStore {
  create(kind: string, input: unknown): Promise<Job>;
  get(id: string): Promise<Job | undefined>;
  update(id: string, patch: Partial<Job>): Promise<void>;
}

export class MemoryJobStore implements JobStore {
  private readonly jobs = new Map<string, Job>();
  async create(kind: string, input: unknown): Promise<Job> {
    const now = new Date().toISOString();
    const job: Job = { id: randomUUID(), kind, status: 'queued', input, createdAt: now, updatedAt: now };
    this.jobs.set(job.id, job);
    return job;
  }
  async get(id: string) { return this.jobs.get(id); }
  async update(id: string, patch: Partial<Job>) {
    const current = this.jobs.get(id);
    if (!current) throw new Error('Job not found');
    this.jobs.set(id, { ...current, ...patch, id, updatedAt: new Date().toISOString() });
  }
}
