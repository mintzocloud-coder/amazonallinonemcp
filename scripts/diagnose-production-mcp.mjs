#!/usr/bin/env node
/**
 * Read-only production MCP and OAuth transport smoke test.
 * Usage: node scripts/diagnose-production-mcp.mjs https://amazonmcp.botsteam.in/mcp
 * No credentials, tokens, or mutation requests are sent.
 */
import { lookup } from 'node:dns/promises';

const raw = process.argv[2] || process.env.MCP_SERVER_URL;
if (!raw) {
  console.error('Usage: node scripts/diagnose-production-mcp.mjs <https://host/mcp>');
  process.exit(2);
}
let target;
try {
  target = new URL(raw);
  if (target.protocol !== 'https:' && !['localhost', '127.0.0.1'].includes(target.hostname)) {
    throw new Error('HTTPS is required for remote MCP');
  }
} catch (error) {
  console.error('Invalid MCP_SERVER_URL:', error.message);
  process.exit(2);
}
const origin = target.origin;
const checks = [];
async function check(name, fn) {
  try {
    const detail = await fn();
    checks.push({ name, ok: true, detail });
    console.log('PASS', name, detail);
  } catch (error) {
    checks.push({ name, ok: false, detail: error.message });
    console.error('FAIL', name, error.message);
  }
}
async function probe(url, { method = 'GET', headers = {}, body } = {}) {
  const response = await fetch(url, { method, headers, body, signal: AbortSignal.timeout(12000), redirect: 'manual' });
  return response;
}
await check('DNS', async () => (await lookup(target.hostname)).address);
await check('HTTPS transport', async () => {
  const response = await probe(origin + '/');
  return 'HTTP ' + response.status;
});
await check('OAuth authorization-server metadata', async () => {
  const response = await probe(origin + '/.well-known/oauth-authorization-server');
  if (!response.ok) throw new Error('HTTP ' + response.status);
  const data = await response.json();
  for (const key of ['issuer', 'authorization_endpoint', 'token_endpoint']) {
    if (typeof data[key] !== 'string') throw new Error('Missing ' + key);
  }
  if (new URL(data.issuer).origin !== origin) throw new Error('OAuth issuer origin mismatch');
  return 'issuer=' + data.issuer;
});
await check('Protected-resource discovery', async () => {
  const response = await probe(origin + '/.well-known/oauth-protected-resource' + target.pathname);
  if (!response.ok) throw new Error('HTTP ' + response.status);
  const data = await response.json();
  if (!data.resource) throw new Error('Missing resource');
  if (new URL(data.resource).origin !== origin) throw new Error('Protected resource origin mismatch');
  return 'resource=' + data.resource;
});
await check('MCP unauthenticated challenge', async () => {
  const response = await probe(target, {
    method: 'POST',
    headers: { 'content-type': 'application/json', accept: 'application/json, text/event-stream' },
    body: JSON.stringify({ jsonrpc: '2.0', id: 1, method: 'initialize', params: {
      protocolVersion: '2025-06-18', capabilities: {}, clientInfo: { name: 'production-smoke', version: '1.0.0' }
    } })
  });
  if (response.status !== 401) throw new Error('Expected 401 for no bearer token, got ' + response.status);
  const challenge = response.headers.get('www-authenticate') || '';
  if (!/^Bearer\b/i.test(challenge)) throw new Error('Missing Bearer WWW-Authenticate challenge');
  return 'HTTP 401 Bearer challenge';
});
console.log(JSON.stringify({ endpoint: target.toString(), checks }, null, 2));
if (checks.some(c => !c.ok)) process.exitCode = 1;
