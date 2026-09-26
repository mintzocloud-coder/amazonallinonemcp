import { randomUUID } from 'node:crypto';
import { mkdir, readFile, rename, writeFile } from 'node:fs/promises';
import { dirname } from 'node:path';
import { withFileMutex } from '../core/file-mutex.js';
import type { AesGcmEnvelope } from '../security/encrypted-store.js';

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
    this.jobs.set(id, {
      ...current,
      ...patch,
      id,
      ownerId: current.ownerId,
      updatedAt: new Date().toISOString()
    });
  }
}

interface JobSnapshot {
  jobs: Record<string, Job>;
}

const EMPTY:JobSnapshot={jobs:{}};

export class FileJobStore implements JobStore {
  constructor(
    private readonly filePath: string,
    private readonly envelope?: AesGcmEnvelope
  ) {}

  async create(kind: string, input: unknown, ownerId?: string): Promise<Job> {
    return withFileMutex(this.filePath, async()=>{
      const state=await this.readSnapshot();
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
      state.jobs[job.id]=job;
      await this.writeSnapshot(state);
      return job;
    });
  }

  async get(id: string, ownerId?: string): Promise<Job | undefined> {
    const state=await this.readSnapshot();
    const job = state.jobs[id];
    if (!job || (ownerId && job.ownerId !== ownerId)) return undefined;
    return job;
  }

  async update(id: string, patch: Partial<Job>, ownerId?: string): Promise<void> {
    await withFileMutex(this.filePath, async()=>{
      const state=await this.readSnapshot();
      const current = state.jobs[id];
      if (!current || (ownerId && current.ownerId !== ownerId)) {
        throw new Error('Job not found');
      }
      state.jobs[id] = {
        ...current,
        ...patch,
        id,
        ownerId: current.ownerId,
        updatedAt: new Date().toISOString()
      };
      await this.writeSnapshot(state);
    });
  }

  private async readSnapshot():Promise<JobSnapshot> {
    try{
      const raw=await readFile(this.filePath,'utf8');
      if(!raw)return structuredClone(EMPTY);

      if(this.envelope){
        try{
          return this.envelope.decrypt<JobSnapshot>(raw);
        }catch{
          // Backward-compatible one-time migration from the old plaintext
          // single-instance store. The next mutation writes encrypted data.
          return JSON.parse(raw) as JobSnapshot;
        }
      }

      return JSON.parse(raw) as JobSnapshot;
    }catch(error){
      if((error as NodeJS.ErrnoException).code==='ENOENT'){
        return structuredClone(EMPTY);
      }
      throw error;
    }
  }

  private async writeSnapshot(state:JobSnapshot):Promise<void> {
    await mkdir(dirname(this.filePath),{recursive:true});
    const temp=this.filePath+'.tmp';
    const serialized=this.envelope
      ? this.envelope.encrypt(state)
      : JSON.stringify(state);
    await writeFile(temp,serialized,{encoding:'utf8',mode:0o600});
    await rename(temp,this.filePath);
  }
}
