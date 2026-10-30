import { createCipheriv, createDecipheriv, randomBytes } from 'node:crypto';

export function decodeEncryptionKey(raw:string):Buffer {
  if(/^[0-9a-f]{64}$/i.test(raw)){
    return Buffer.from(raw,'hex');
  }

  // Buffer.from(value, 'base64') silently ignores whitespace and invalid
  // characters. Reject malformed keys rather than accepting a different
  // 32-byte secret than the operator intended (especially during migration).
  // A 32-byte key is exactly 43 base64 characters, optionally followed by '='.
  if(/^[A-Za-z0-9+/]{43}=?$/.test(raw)){
    const decoded=Buffer.from(raw,'base64');
    // Round-trip also rejects noncanonical trailing pad bits.
    if(decoded.length===32 &&
       decoded.toString('base64').replace(/=$/,'')===raw.replace(/=$/,'')){
      return decoded;
    }
  }

  throw new Error(
    'Encryption key must be exactly 32 bytes encoded as 64 hex chars or canonical base64'
  );
}

export interface SecretRecordStore {
  get(key: string): Promise<string | undefined>;
  set(key: string, encryptedValue: string): Promise<void>;
  delete(key: string): Promise<void>;
}

export class AesGcmEnvelope {
  constructor(private readonly key: Buffer) {
    if (key.length !== 32) throw new Error('AES-256-GCM key must be 32 bytes');
  }

  encrypt(value: unknown): string {
    const iv = randomBytes(12);
    const cipher = createCipheriv('aes-256-gcm', this.key, iv);
    const plaintext = Buffer.from(JSON.stringify(value), 'utf8');
    const ciphertext = Buffer.concat([cipher.update(plaintext), cipher.final()]);
    const tag = cipher.getAuthTag();
    return Buffer.concat([iv, tag, ciphertext]).toString('base64url');
  }

  decrypt<T>(payload: string): T {
    const raw = Buffer.from(payload, 'base64url');
    const iv = raw.subarray(0, 12);
    const tag = raw.subarray(12, 28);
    const ciphertext = raw.subarray(28);
    const decipher = createDecipheriv('aes-256-gcm', this.key, iv);
    decipher.setAuthTag(tag);
    const plaintext = Buffer.concat([decipher.update(ciphertext), decipher.final()]);
    return JSON.parse(plaintext.toString('utf8')) as T;
  }
}

export class EncryptedJsonStore {
  constructor(private readonly records: SecretRecordStore, private readonly envelope: AesGcmEnvelope) {}

  async get<T>(key: string): Promise<T | undefined> {
    const raw = await this.records.get(key);
    return raw ? this.envelope.decrypt<T>(raw) : undefined;
  }
  async set<T>(key: string, value: T): Promise<void> {
    await this.records.set(key, this.envelope.encrypt(value));
  }
  async delete(key: string): Promise<void> {
    await this.records.delete(key);
  }
}
