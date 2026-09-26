# Architecture

## Safety-first request path

1. Bind seller and marketplace to the authenticated session.
2. Resolve SP-API region from marketplace ID.
3. Classify operation risk.
4. Validate schema and preconditions.
5. For writes, default to validation/dry-run where Amazon supports it.
6. Require explicit approval for real writes.
7. Apply operation-specific adaptive rate limits.
8. Execute with LWA auth, 401 refresh, and bounded retries.
9. Read back and verify postconditions.
10. Persist evidence and audit records.

## Contract verification

The HTTP-contract forever guard (`tests/http-contract-coverage.test.ts`) locks
in the one-time manual verification of every operation descriptor's exact
method + path against Amazon's official contracts (performed 2026-09-26
against the `amzn/selling-partner-api-models` OpenAPI JSONs for SP-API and
Amazon's official Ads Postman collections / unified campaign OpenAPI spec for
Ads). It cross-checks three developer-authored artifacts against each other:

- source descriptors (`src/domains`, `src/ads`) vs the runtime inventory
  (`tests/http-contract/all-operations.ts`),
- both vs the official-method+path registry
  (`tests/http-contract/expected-contracts.ts`),
- all three vs invocation tests (`tests/http-contract/*.contract.ts` via
  `assertContract`, plus genuine mock-backed focused tests detected by AST in
  `tests/http-contract/descriptor-inventory.ts`).

Trust model, stated plainly: the registry's "official" status rests on that
manual 2026-09-26 verification — there is no automated re-check against
Amazon's live specs. The guard guarantees drift prevention (a new descriptor
without a registry row fails; a stale or disagreeing row fails; an unwired
module fails; an operation with no genuine invocation test fails). It does
NOT detect a from-scratch fabrication where a fake descriptor, a plausible
registry row, and a fake test are all consistent with each other; that needs
human review against Amazon's published specs.

Recommended follow-up: vendor the official spec models the registry was
verified against (or a hash manifest of them) under `scripts/vendor-contracts/`,
so a future CI step can re-check the registry against the pinned specs instead
of relying on the manual verification alone. This was deliberately not done
yet: the full official model set (68 SP-API OpenAPI JSONs + Ads Postman
collections) is too large to vendor casually without bloating the repo.

## Long-running operations

Reports, feeds, Data Kiosk and asynchronous Amazon operations should return durable job IDs rather than holding an MCP request open for several minutes.

## Persistence

The default `STATE_BACKEND=file` mode is for one active server instance and
keeps OAuth, jobs and notification state in encrypted local files.

`STATE_BACKEND=distributed` provides the shared-state prerequisite for
active-active replicas:

- PostgreSQL stores encrypted Seller Central OAuth state, Amazon Ads sessions,
  durable jobs and notification events; notification claiming uses row locking
  with `SKIP LOCKED` so only one replica processes an event.
- PostgreSQL also stores append-only audit/evidence records. Audit payloads are
  digests/metadata, not raw restricted data.
- Redis stores mutation idempotency reservations, one-time approval replay
  records and shared SP-API/Ads rate-limit buckets. Mutation keys are reserved
  atomically before network execution.
- AWS KMS protects the AES-256 state-envelope data key. The encrypted data-key
  ciphertext is stored once in PostgreSQL; concurrent first replicas converge
  on the same key through a uniqueness race.
- OAuth pending/code consumption and refresh-grant rotation are atomic across
  replicas.

MCP Streamable HTTP transport sessions remain process-local, so an active-active
load balancer must use session affinity for a given `Mcp-Session-Id`.

No plaintext refresh tokens should be written to logs or repositories.

## Multi-tenant isolation

Remote sessions are bound to the authenticated Amazon seller before any MCP
tool runs. Marketplace scope, owner approvals, audit evidence and mutation
idempotency therefore inherit the seller identity from the authenticated
session rather than from caller-supplied seller IDs.

In file-backed mode, audit logs, idempotency state, durable jobs and
notification events default to seller-specific paths under
`.data/sellers/<sellerId>/...`. Explicit path environment variables still win
for backward-compatible single-seller deployments.

SP-API and Amazon Ads rate limiting is partitioned by seller and operation.
The process-wide limiter uses `sellerId + "\n" + operationId` as the bucket
key, so one seller's Amazon usage plan cannot throttle or inflate another
seller's local bucket. Distributed Redis rate-limit keys use the same seller
partitioning.

Amazon Ads OAuth linkage remains per seller: the authenticated Seller Central
seller ID selects that seller's Ads session and advertiser profiles. An Ads
session linked for one seller is never injected into another seller's MCP
request context.


## Multiple seller accounts per user

Remote (SaaS) mode lets one login connect several Amazon seller accounts and
pick one per tool call. Local stdio mode remains single-seller
(`LWA_REFRESH_TOKEN` env) — multi-seller is a remote-mode feature.

**Session families.** Every bearer lineage is keyed by a stable `familyId`
UUID minted in `PersistentOAuthStore.issue()` / `PostgresOAuthStore.issue()`
and stored on both the access and refresh records. Refresh rotation
(`exchangeRefreshToken`: `takeRefresh` → `issue`) propagates the same
`familyId`. For bearer lineages issued before this feature, the provider
recovers the family via `SellerConnectionStore.findFamilyBySellerId()` and
the session handler lazily migrates the bearer-bound seller as the family's
primary connection, so the connection list always reflects the login.

**Connect flow per account.** The first Seller Central OAuth login creates a
fresh family and upserts that seller as the family's first (primary)
connection. Additional accounts go through
`GET /oauth/amazon/add-account` (bearer-authenticated, optional `?label=`):
it creates a `PendingOAuth` tagged `{action:'add_account', familyId}` and
redirects to Seller Central consent. On callback, the provider does NOT
issue a new bearer — it upserts the new Amazon tokens into the connection
store under the pending's `familyId` and renders an HTML success page
("Seller account X connected. You can close this window.").

**Encrypted storage.** Connections live in `.data/seller-connections.enc`
(`SELLER_CONNECTIONS_PATH` override), an AES-256-GCM envelope file store
reusing the same pattern as the OAuth and Ads stores. Refresh tokens are
never stored in plaintext. The store is file-backed in both file and
distributed modes (it uses the distributed KMS envelope when
`STATE_BACKEND=distributed`); moving it to the Postgres kv is future work.

**Per-request selection and defaulting.** In the remote `sessionHandler`,
after `getAccess` and before the approval check, the handler loads the
family's connections and reads an optional `sellerId` tool argument. If
provided, it must match a connected sellerId or the request fails with a
hard error naming the valid sellerIds (never tokens). If omitted, the
primary connection is used; with no connections at all the handler falls
back to today's bearer-bound seller behavior. The selected seller's
refresh token builds the `AmazonSession`, so approval-grant verification,
rate limiting, audit, and Ads session injection all inherit the SELECTED
seller. `lastUsedAt` is updated on every selection.

**Tools.** `list_connected_sellers` (read-only) returns
`[{sellerId, label, marketplaceIds, isPrimary}]` — never tokens.
`set_primary_seller` (mutating, owner-approval gated) validates membership
and flips `isPrimary`. Both read the per-request connection context. A
`sellerId` argument may also be passed to any other tool call to target a
non-primary account for that call.
