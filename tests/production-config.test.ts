import { describe, expect, it } from 'vitest';
import { remoteListenAddress, remoteTrustProxyHops, validateRemoteEnvironment } from '../src/config/production.js';

function env(overrides:Record<string,string|undefined>={}):NodeJS.ProcessEnv {
  return {
    MCP_SERVER_URL:'https://mcp.example.test/mcp',
    LWA_CLIENT_ID:'client',
    LWA_CLIENT_SECRET:'secret',
    TOKEN_ENCRYPTION_KEY:Buffer.alloc(32,1).toString('base64'),
    APPROVAL_MODE:'runtime',
    OWNER_APPROVAL_SECRET:Buffer.alloc(32,2).toString('base64'),
    OWNER_ADMIN_TOKEN:'a'.repeat(32),
    ...overrides
  };
}

describe('remote production configuration',()=>{
  it('does not trust spoofable forwarded IP headers on direct connections by default',()=>{
    expect(remoteTrustProxyHops(env())).toBe(0);
    expect(remoteTrustProxyHops(env({MCP_TRUST_PROXY_HOPS:'0'}))).toBe(0);
  });

  it('allows explicit trusted reverse-proxy hops and rejects unsafe values',()=>{
    expect(remoteTrustProxyHops(env({MCP_TRUST_PROXY_HOPS:'1'}))).toBe(1);
    expect(remoteTrustProxyHops(env({MCP_TRUST_PROXY_HOPS:'2'}))).toBe(2);
    for(const value of ['-1','1.5','NaN','Infinity','6','01',' 1','true']){
      expect(()=>validateRemoteEnvironment(env({MCP_TRUST_PROXY_HOPS:value})))
        .toThrow(/MCP_TRUST_PROXY_HOPS/);
    }
  });

  it('keeps local listener defaults and explicit overrides',()=>{
    expect(remoteListenAddress(env())).toEqual({host:'127.0.0.1',port:3000});
    expect(remoteListenAddress(env({MCP_HTTP_HOST:'0.0.0.0',MCP_HTTP_PORT:'4000'})))
      .toEqual({host:'0.0.0.0',port:4000});
  });

  it('binds Cloud Run to all interfaces and honors the injected PORT',()=>{
    const cloudEnv=env({K_SERVICE:'amazon-mcp',PORT:'8080',MCP_HTTP_PORT:'3000'});
    expect(remoteListenAddress(cloudEnv)).toEqual({host:'0.0.0.0',port:8080});
    expect(remoteListenAddress(env({K_SERVICE:'amazon-mcp'})))
      .toEqual({host:'0.0.0.0',port:8080});
  });

  it('rejects loopback Cloud Run bind and invalid ports',()=>{
    expect(()=>validateRemoteEnvironment(env({
      K_SERVICE:'amazon-mcp',MCP_HTTP_HOST:'127.0.0.1'
    }))).toThrow(/non-loopback/);
    expect(()=>remoteListenAddress(env({MCP_HTTP_PORT:'65536'}))).toThrow(/listen port/);
  });

  it('rejects malformed 32-byte encryption keys instead of silently decoding them',()=>{
    const canonical=Buffer.alloc(32,1).toString('base64');
    expect(()=>validateRemoteEnvironment(env({
      TOKEN_ENCRYPTION_KEY:canonical+'?'
    }))).toThrow(/Encryption key/);
    expect(()=>validateRemoteEnvironment(env({
      TOKEN_ENCRYPTION_KEY:' '+canonical
    }))).toThrow(/Encryption key/);
    expect(validateRemoteEnvironment(env({
      TOKEN_ENCRYPTION_KEY:Buffer.alloc(32,1).toString('hex')
    })).stateBackend).toBe('file');
  });

  it('accepts the secure production baseline',()=>{
    expect(validateRemoteEnvironment(env())).toMatchObject({
      approvalMode:'runtime',
      adsConfigured:false,
      notificationSqsConfigured:false
    });
  });

  it('rejects legacy boolean approval mode in remote production',()=>{
    expect(()=>validateRemoteEnvironment(env({
      APPROVAL_MODE:'legacy-boolean'
    }))).toThrow(/Invalid remote production configuration/);
  });

  it.each([
    'https://mcp.example.test/mcp',
    'http://localhost:3000/mcp'
  ])('rejects explicit legacy approval opt-in on remote URL %s',url=>{
    expect(()=>validateRemoteEnvironment(env({
      MCP_SERVER_URL:url,
      APPROVAL_MODE:'legacy-boolean',
      ALLOW_LEGACY_APPROVAL:'true'
    }))).toThrow(/APPROVAL_MODE must be runtime/);
  });

  it('rejects a weak owner admin token',()=>{
    expect(()=>validateRemoteEnvironment(env({
      OWNER_ADMIN_TOKEN:'short'
    }))).toThrow(/OWNER_ADMIN_TOKEN/);
  });

  it('accepts distributed state with Postgres Redis and KMS and no static state key',()=>{
    expect(validateRemoteEnvironment(env({
      STATE_BACKEND:'distributed',
      TOKEN_ENCRYPTION_KEY:undefined,
      POSTGRES_URL:'postgresql://user:pass@db.example.test/amazonmcp',
      REDIS_URL:'redis://redis.example.test:6379',
      STATE_KMS_KEY_ID:'arn:aws:kms:us-east-1:123456789012:key/test'
    }))).toMatchObject({
      stateBackend:'distributed',
      kmsConfigured:true
    });
  });

  it('fails closed when distributed state is missing a required backend',()=>{
    expect(()=>validateRemoteEnvironment(env({
      STATE_BACKEND:'distributed',
      TOKEN_ENCRYPTION_KEY:undefined,
      POSTGRES_URL:'postgresql://user:pass@db.example.test/amazonmcp',
      STATE_KMS_KEY_ID:'kms-key'
    }))).toThrow(/REDIS_URL/);
  });

  it('rejects file-backed state on Cloud Run even with an encryption key',()=>{
    expect(()=>validateRemoteEnvironment(env({
      K_SERVICE:'amazon-mcp',
      STATE_BACKEND:'file'
    }))).toThrow(/Cloud Run requires STATE_BACKEND=distributed/);
  });

  it('allows Cloud Run only with configured shared state',()=>{
    expect(validateRemoteEnvironment(env({
      K_SERVICE:'amazon-mcp',
      STATE_BACKEND:'distributed',
      TOKEN_ENCRYPTION_KEY:undefined,
      POSTGRES_URL:'postgresql://user:pass@db.example.test/amazonmcp',
      REDIS_URL:'redis://redis.example.test:6379',
      STATE_KMS_KEY_ID:'arn:aws:kms:us-east-1:123456789012:key/test'
    }))).toMatchObject({stateBackend:'distributed'});
  });

  it('requires Ads client ID and secret as a pair',()=>{
    expect(()=>validateRemoteEnvironment(env({
      ADS_LWA_CLIENT_ID:'ads-client'
    }))).toThrow(/must be configured together/);
  });
});
