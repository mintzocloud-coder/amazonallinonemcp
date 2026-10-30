import { describe, expect, it } from 'vitest';
import { AesGcmEnvelope, decodeEncryptionKey } from '../src/security/encrypted-store.js';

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

  it('accepts exactly 32-byte canonical hex, padded and unpadded base64 keys',()=>{
    const key=Buffer.alloc(32,7);
    expect(decodeEncryptionKey(key.toString('hex'))).toEqual(key);
    expect(decodeEncryptionKey(key.toString('base64'))).toEqual(key);
    expect(decodeEncryptionKey(key.toString('base64').replace(/=$/,''))).toEqual(key);
  });

  it('rejects malformed base64 that Node would silently decode',()=>{
    const valid=Buffer.alloc(32,7).toString('base64');
    for(const invalid of [
      valid+'?',
      valid+'\\n',
      valid+' ',
      valid.replace(/=$/,'=='),
      ' '+valid,
      valid.slice(0,-2)+'?='
    ]){
      expect(()=>decodeEncryptionKey(invalid)).toThrow(/Encryption key/);
    }
  });

  it('rejects noncanonical trailing base64 pad bits',()=>{
    const valid=Buffer.alloc(32,7).toString('base64');
    // Last data sextet has only four meaningful bits for a 32-byte key.
    // Flipping one of its two unused bits must not produce a second spelling.
    const alphabet='ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/';
    const finalIndex=alphabet.indexOf(valid[42]);
    const malformed=valid.slice(0,42)+alphabet[finalIndex^1]+'=';
    expect(Buffer.from(malformed,'base64')).toEqual(Buffer.alloc(32,7));
    expect(()=>decodeEncryptionKey(malformed)).toThrow(/Encryption key/);
  });
});
