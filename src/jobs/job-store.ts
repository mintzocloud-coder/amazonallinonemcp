import { randomUUID } from 'node:crypto';
import { mkdir, readFile, rename, writeFile } from 'node:fs/promises';
import { dirname } from 'node:path';

export type JobStatus = 'queued' | 'running' | 'succeeded' | 'failed';

export interface Job<T = unknown> {
  id: string;
  ownerId?: string;
  kind: string;
  status: JobStatus;
  input: unknown;
  result?: T;
  error?: string;
  createdAt: string;
  updatedAt: string;
}

export interface JobStore {
  create(kind: string, input: unknown, ownerId?: string): Promise<Job>;
  get(id: string, ownerId?: string): Promise<Job | undefined>;
  update(id: string, patch: Partial<Job>, ownerId?: string): Promise<void>;
}

export class MemoryJobStore implements JobStore {
  private readonly jobs = new Map<string, Job>();

  async create(kind: string, input: unknown, ownerId?: string): Promise<Job> {
    const now = new Date().toISOString();
    const job: Job = {
      id: randomUUID(),
      ownerId,
      kind,
      status: 'queued',
      input,
      createdAt: now,
      updatedAt: now
    };
    this.jobs.set(job.id, job);
    return job;
  }

  async get(id: string, ownerId?: string): Promise<Job | undefined> {
    const job = this.jobs.get(id);
    if (!job || (ownerId && job.ownerId !== ownerId)) return undefined;
    return job;
  }

  async update(id: string, patch: Partial<Job>, ownerId?: string): Promise<void> {
    const current = await this.get(id, ownerId);
    if (!current) throw new Error('Job not found');
    this.jobs.set(id, { ...current, ...patch, id, ownerId: current.ownerId, updatedAt: new Date().toISOString() });
  }
}

interface JobSnapshot {
  jobs: Record<string, Job>;
}

export class FileJobStore implements JobStore {
  private loaded = false;
  private state: JobSnapshot = { jobs: {} };
  private writeChain: Promise<void> = Promise.resolve();

  constructor(private readonly filePath: string) {}

  async create(kind: string, input: unknown, ownerId?: string): Promise<Job> {
    await this.load();
    const now = new Date().toISOString();
    const job: Job = {
      id: randomUUID(),
      ownerId,
      kind,
      status: 'queued',
      input,
      createdAt: now,
      updatedAt: now
    };
    this.state.jobs[job.id] = job;
    await this.flush();
    return job;
  }

  async get(id: string, ownerId?: string): Promise<Job | undefined> {
    await this.load();
    const job = this.state.jobs[id];
    if (!job || (ownerId && job.ownerId !== ownerId)) return undefined;
    return job;
  }

  async update(id: string, patch: Partial<Job>, ownerId?: string): Promise<void> {
    await this.load();
    const current = this.state.jobs[id];
    if (!current || (ownerId && current.ownerId !== ownerId)) throw new Error('Job not found');
    this.state.jobs[id] = {
      ...current,
      ...patch,
      id,
      ownerId: current.ownerId,
      updatedAt: new Date().toISOString()
    };
    await this.flush();
  }

  private async load(): Promise<void> {
    if (this.loaded) return;
    this.loaded = true;
    try {
      const raw = await readFile(this.filePath, 'utf8');
      this.state = JSON.parse(raw) as JobSnapshot;
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code !== 'ENOENT') throw error;
    }
  }

  private flush(): Promise<void> {
    this.writeChain = this.writeChain.then(async () => {
      await mkdir(dirname(this.filePath), { recursive: true });
      const temp = `${this.filePath}.tmp`;
      await writeFile(temp, JSON.stringify(this.state), { encoding: 'utf8', mode: 0o600 });
      await rename(temp, this.filePath);
    });
    return this.writeChain;
  }
}
