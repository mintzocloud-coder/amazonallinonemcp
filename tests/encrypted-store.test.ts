import { describe, expect, it } from 'vitest';
import { AesGcmEnvelope } from '../src/security/encrypted-store.js';

describe('AES-GCM envelope',()=>{
  it('round-trips encrypted JSON and does not expose plaintext',()=>{
    const key=Buffer.alloc(32,7);
    const envelope=new AesGcmEnvelope(key);
    const payload={refreshToken:'secret-token',sellerId:'SELLER'};
    const encrypted=envelope.encrypt(payload);
    expect(encrypted).not.toContain('secret-token');
    expect(envelope.decrypt<typeof payload>(encrypted)).toEqual(payload);
  });

  it('rejects an invalid key length',()=>{
    expect(()=>new AesGcmEnvelope(Buffer.alloc(16))).toThrow();
  });
});
