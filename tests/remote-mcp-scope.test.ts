import { describe, expect, it } from 'vitest';
import { readFile } from 'node:fs/promises';

describe('remote MCP OAuth scope gate', () => {
  it('requires mcp:tools on protected MCP endpoints', async () => {
    const source = await readFile('src/remote/server.ts', 'utf8');
    const middleware = source.match(/const auth=requireBearerAuth\(\{([\s\S]*?)\}\);/);
    expect(middleware, 'Bearer middleware must be present').not.toBeNull();
    expect(middleware![1]).toMatch(/requiredScopes:\s*\[\s*['"]mcp:tools['"]\s*\]/);
    expect(source).toMatch(/scopesSupported:\s*\[\s*['"]mcp:tools['"]\s*\]/);
  });
});
