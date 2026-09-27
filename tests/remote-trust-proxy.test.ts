import { describe, expect, it } from 'vitest';
import { readFile } from 'node:fs/promises';

// Regression test: the remote server runs behind Caddy, which sets
// X-Forwarded-For. Without `app.set('trust proxy', ...)` the MCP SDK's
// OAuth rate limiter (express-rate-limit) throws
// ERR_ERL_UNEXPECTED_X_FORWARDED_FOR on every OAuth request, breaking
// authentication for ChatGPT and other remote clients.
describe('remote server proxy trust',()=>{
  it('sets trust proxy for the Express app behind Caddy',async()=>{
    const source=await readFile('src/remote/server.ts','utf8');
    expect(source).toMatch(/app\.set\(\s*['"]trust proxy['"]\s*,/);
  });
});
