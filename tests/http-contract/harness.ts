/**
 * Shared harness for HTTP contract tests (tests/http-contract/*.contract.ts).
 *
 * Each contract test invokes a service method with a mocked client and asserts the
 * outgoing request's operation descriptor matches the officially-verified contract
 * in EXPECTED_CONTRACTS (exact op id, HTTP method, and path template shape).
 */
import { expect, vi } from 'vitest';
import { EXPECTED_CONTRACTS } from './expected-contracts.js';
import { withApprovalGrant } from '../../src/security/approval.js';

/** Canned marketplace id used across SP-API contract tests. */
export const MID = 'ATVPDKIKX0DER';
/** Canned ads profile id used across Ads contract tests. */
export const PROFILE = 'PROFILE1';

export function mockRequest(...responses: unknown[]) {
  const request = vi.fn();
  for (const r of responses) request.mockResolvedValueOnce(r);
  request.mockResolvedValue({});
  return request;
}

function approvalGrant(toolName: string) {
  return {
    approvalId: 'contract-test',
    toolName,
    sellerId: 'SELLER1',
    scopeId: 'SELLER1',
    marketplaceId: MID,
    expiresAt: Math.floor(Date.now() / 1000) + 60
  };
}

/** Run a write-tool call inside a runtime approval grant. */
export function approved<T>(toolName: string, fn: () => T): T {
  return withApprovalGrant(approvalGrant(toolName), fn);
}

function templateRegex(template: string): RegExp {
  const parts = template.split(/(\{[^}]+\})/g);
  const rx = parts
    .map((p) => (p.startsWith('{') ? '[^/]+' : p.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')))
    .join('');
  return new RegExp(`^${rx}$`);
}

/**
 * Assert that the service issued a request with the given operation id and that
 * its method + resolved path match the officially-verified contract.
 *
 * The matching call is found by operation id (not by position), so read-before-
 * write and read-back helper patterns don't affect the assertion.
 *
 * `resolvedPath` is the exact path the code must produce with ids substituted; it
 * must additionally match the official template shape (each {param} filled).
 */
export function assertContract(
  request: ReturnType<typeof vi.fn>,
  opId: string,
  resolvedPath: string
): void {
  const expected = EXPECTED_CONTRACTS[opId];
  expect(expected, `missing EXPECTED_CONTRACTS entry for ${opId}`).toBeDefined();
  const calls = request.mock.calls as Array<Array<{ id: string; method: string; path: string }>>;
  const match = calls.find(([op]) => op && op.id === opId);
  expect(match, `expected ${opId} to issue an HTTP request`).toBeDefined();
  const [op] = match!;
  expect(op.method).toBe(expected.method);
  expect(
    resolvedPath,
    `resolved path for ${opId} does not match the official template ${expected.path}`
  ).toMatch(templateRegex(expected.path));
  expect(op.path).toBe(resolvedPath);
}
