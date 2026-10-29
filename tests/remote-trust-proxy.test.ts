import { describe, expect, it } from 'vitest';
import { readFile } from 'node:fs/promises';

// Security regression: trusting forwarded IP headers on an internet-facing
// listener lets direct clients spoof their IP and bypass OAuth rate limits.
// Reverse-proxy trust must be explicit and environment-scoped.
describe('remote server proxy trust',()=>{
  it('uses the validated per-deployment proxy hop count rather than trusting all requests',async()=>{
    const source=await readFile('src/remote/server.ts','utf8');
    expect(source).toMatch(/app\.set\(\s*['"]trust proxy['"]\s*,\s*remoteTrustProxyHops\(env\)\s*\)/);
    expect(source).not.toMatch(/app\.set\(\s*['"]trust proxy['"]\s*,\s*(?:true|1)\s*\)/);
  });
});
