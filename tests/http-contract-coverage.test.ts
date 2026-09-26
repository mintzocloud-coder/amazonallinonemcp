/**
 * HTTP-contract forever guard.
 *
 * TRUST MODEL (read before changing this file):
 *
 * The registry's "official" status rests on the one-time MANUAL verification
 * performed on 2026-09-26 against Amazon's published API contracts:
 *   - SP-API entries: matched method + normalized path against Amazon's
 *     official amzn/selling-partner-api-models repository (68 OpenAPI JSON
 *     model files).
 *   - Ads entries: matched against Amazon's official Ads Postman collections
 *     (amzn/ads-advanced-tools-docs) and the official unified campaign
 *     OpenAPI spec.
 * There is NO automated re-verification against Amazon's live specs: the
 * guard cannot tell that a descriptor row is wrong relative to Amazon, only
 * that the developer-authored artifacts disagree with EACH OTHER.
 *
 * What the guard DOES guarantee (drift prevention):
 *   1. a new code descriptor without a registry row fails CI,
 *   2. a registry row whose method/path disagrees with the code descriptor
 *      fails CI,
 *   3. a registry row that no longer matches any code descriptor fails CI,
 *   4. a statically-declared descriptor never wired into the runtime
 *      inventory fails CI,
 *   5. an operation with neither a generated assertContract test nor a
 *      genuine mock-backed focused test asserting exact method+path fails CI.
 *
 * What the guard does NOT guarantee:
 *   - a from-scratch fabrication (fake descriptor + plausible registry row +
 *     fake invocation test, all consistent with each other) passes every
 *     check above. Catching that requires human review against Amazon's
 *     official specs, or a future CI step that re-checks the registry
 *     against vendored official spec models (see docs/ARCHITECTURE.md).
 *
 * The pre-existing-test detector (extractPreExistingContractCoverage) only
 * credits a test file when it structurally demonstrates a genuine mock-backed
 * assertion: the file creates an HTTP mock, wires it into a service, invokes
 * the service, and asserts method+path on the mock's captured calls
 * (`<mock>.mock.calls`). Bare assertions on a plain object are rejected.
 *
 * This meta-test locks in the endpoint-verification work: every Amazon API
 * operation descriptor declared in src/domains and src/ads must
 *   1. be registered in tests/http-contract/expected-contracts.ts with the
 *      exact official method + path (and vice versa — no stale rows),
 *   2. be present in the runtime inventory (tests/http-contract/all-operations.ts),
 *   3. have an invocation test asserting the exact HTTP method and resolved
 *      path (generated tests/http-contract/*.contract.ts via assertContract,
 *      or a pre-existing focused test asserting method + path).
 *
 * Known non-static Amazon-calling paths (documented, intentionally outside
 * the descriptor inventory):
 *   - MessagingService.executeAdvertisedAction: POSTs to a path Amazon
 *     advertises at runtime for the order; the code restricts it to
 *     /messaging/v1/orders/{order}/messages/{action} and only fires when the
 *     action appears in Amazon's advertised hrefs. Covered by
 *     tests/http-contract/messaging.contract.ts.
 *   - SolicitationsService.executeAllowedAction: same pattern for
 *     /solicitations/v1/orders/{...}; path must start with
 *     /solicitations/v1/orders/.
 *   - AdsOfficialMcpClient: transports over /mcp/{tool}; outside the
 *     AdsOperation descriptor model by design.
 */
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { EXPECTED_CONTRACTS } from './http-contract/expected-contracts.js';
import { ALL_OPERATIONS } from './http-contract/all-operations.js';
import {
  extractStaticDescriptorIds,
  extractPreExistingContractCoverage,
} from './http-contract/descriptor-inventory.js';

/** Descriptor IDs whose path is only known at runtime (Amazon-advertised). */
const DYNAMIC_PATH_ALLOWLIST = new Set([
  'messaging.executeAllowedAction.*.v1',
  'solicitations.executeAllowedAction.v1',
]);

describe('http-contract forever guard', () => {
  it('registry and runtime inventory agree bidirectionally on method+path', () => {
    const runtimeById = new Map<string, { method: string; path: string }>();
    const duplicates: string[] = [];
    for (const op of ALL_OPERATIONS) {
      if (runtimeById.has(op.id)) duplicates.push(op.id);
      runtimeById.set(op.id, { method: op.method, path: op.path });
    }
    expect(duplicates).toEqual([]);

    const registryIds = Object.keys(EXPECTED_CONTRACTS);
    expect(new Set(registryIds).size).toBe(registryIds.length);

    const missingFromRegistry = [...runtimeById.keys()].filter(
      (id) => !(id in EXPECTED_CONTRACTS)
    );
    expect(missingFromRegistry).toEqual([]);

    const missingFromRuntime = registryIds.filter(
      (id) => !runtimeById.has(id)
    );
    expect(missingFromRuntime).toEqual([]);

    const mismatches: string[] = [];
    for (const id of registryIds) {
      const expected = EXPECTED_CONTRACTS[id];
      const actual = runtimeById.get(id)!;
      if (expected.method !== actual.method || expected.path !== actual.path) {
        mismatches.push(
          `${id}: registry ${expected.method} ${expected.path} != runtime ${actual.method} ${actual.path}`
        );
      }
      if (!expected.source || expected.source.trim().length === 0) {
        mismatches.push(`${id}: registry entry lacks a verification source`);
      }
    }
    expect(mismatches).toEqual([]);
  });

  it('static source scan finds no descriptor outside the runtime inventory', () => {
    const { found, unresolved } = extractStaticDescriptorIds();
    expect(
      unresolved.map((u) => `${u.file}: ${u.detail}`)
    ).toEqual([]);

    const runtimeIds = new Set(ALL_OPERATIONS.map((op) => op.id));
    const notWired = found.filter(
      (d) => !d.dynamicPath && !runtimeIds.has(d.id)
    );
    expect(
      notWired.map((d) => `${d.id} (${d.file})`)
    ).toEqual([]);

    const dynamicIds = found
      .filter((d) => d.dynamicPath)
      .map((d) => d.id);
    const unexpectedDynamic = dynamicIds.filter(
      (id) => !DYNAMIC_PATH_ALLOWLIST.has(id)
    );
    expect(unexpectedDynamic).toEqual([]);
    // The allowlist itself must stay accurate: every allowlisted dynamic ID
    // must still exist in sources.
    for (const id of DYNAMIC_PATH_ALLOWLIST) {
      expect(dynamicIds).toContain(id);
    }
  });

  it('every registered operation has an invocation test asserting exact method+path', () => {
    // 1. Generated contract tests name the descriptor ID directly.
    const generatedIds = new Set<string>();
    const contractDir = 'tests/http-contract';
    for (const f of readdirSync(contractDir)) {
      if (!f.endsWith('.contract.ts')) continue;
      const src = readFileSync(join(contractDir, f), 'utf8');
      for (const m of src.matchAll(
        /assertContract\(request,\s*'([^']+)'/g
      )) {
        generatedIds.add(m[1]);
      }
    }

    // 2. Pre-existing focused tests: only genuinely mock-backed assertions
    //    count — the detector (tests/http-contract/descriptor-inventory.ts)
    //    requires the file to create an HTTP mock, wire it into a service,
    //    invoke the service, and assert method+path on the mock's captured
    //    calls. Bare assertions on a plain object are rejected.
    const preExisting = extractPreExistingContractCoverage(EXPECTED_CONTRACTS);

    const uncovered = Object.keys(EXPECTED_CONTRACTS).filter(
      (id) => !generatedIds.has(id) && !preExisting.has(id)
    );
    expect(uncovered).toEqual([]);

    // Sanity: the guard itself must see a healthy mix, not an empty registry.
    expect(Object.keys(EXPECTED_CONTRACTS).length).toBeGreaterThan(300);
    expect(generatedIds.size).toBeGreaterThan(200);
    expect(preExisting.size).toBeGreaterThan(40);
  });
});
