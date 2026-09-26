import {
  DecryptCommand,
  GenerateDataKeyCommand,
  KMSClient
} from '@aws-sdk/client-kms';
import type { Pool } from 'pg';
import {
  getPostgresMeta,
  setPostgresMetaIfAbsent
} from '../distributed/postgres.js';

const META_KEY='state.kms.encrypted-data-key.v1';
const ENCRYPTION_CONTEXT={
  application:'amazonallinonemcp',
  purpose:'distributed-state-envelope-v1'
};

async function decryptStoredKey(
  client:KMSClient,
  keyId:string,
  encrypted:string
):Promise<Buffer> {
  const response=await client.send(new DecryptCommand({
    KeyId:keyId,
    CiphertextBlob:Buffer.from(encrypted,'base64'),
    EncryptionContext:ENCRYPTION_CONTEXT
  }));
  if(!response.Plaintext){
    throw new Error('AWS KMS returned no plaintext data key');
  }
  const key=Buffer.from(response.Plaintext);
  if(key.length!==32){
    key.fill(0);
    throw new Error('AWS KMS state data key must be exactly 32 bytes');
  }
  return key;
}

export async function resolveKmsStateDataKey(
  pool:Pool,
  input:{
    keyId:string;
    region?:string;
  }
):Promise<Buffer> {
  const client=new KMSClient(
    input.region?{region:input.region}:{}
  );

  const stored=await getPostgresMeta(pool,META_KEY);
  if(stored){
    return decryptStoredKey(client,input.keyId,stored);
  }

  const generated=await client.send(new GenerateDataKeyCommand({
    KeyId:input.keyId,
    KeySpec:'AES_256',
    EncryptionContext:ENCRYPTION_CONTEXT
  }));
  if(!generated.Plaintext||!generated.CiphertextBlob){
    throw new Error('AWS KMS did not return a complete data key');
  }

  const plaintext=Buffer.from(generated.Plaintext);
  if(plaintext.length!==32){
    plaintext.fill(0);
    throw new Error('AWS KMS generated an invalid state data key length');
  }

  const encrypted=Buffer.from(generated.CiphertextBlob).toString('base64');
  const won=await setPostgresMetaIfAbsent(pool,META_KEY,encrypted);
  if(won){
    return plaintext;
  }

  // Another replica initialized the shared key first. Discard this plaintext
  // and decrypt the single ciphertext that won the Postgres uniqueness race.
  plaintext.fill(0);
  const winner=await getPostgresMeta(pool,META_KEY);
  if(!winner){
    throw new Error('AWS KMS shared data-key initialization race lost without a winner');
  }
  return decryptStoredKey(client,input.keyId,winner);
}
