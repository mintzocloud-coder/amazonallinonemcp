# Release Completion Checklist

This file tracks the remaining work between the current production-oriented
implementation and a seller-account-certified release.

## Completed foundation

- [x] Seller Central OAuth and encrypted persistent sessions
- [x] Regional add-account consent links (NA/EU/FE), pending-region persistence, and region-aware marketplace discovery (unit coverage only)
- [x] Amazon Ads OAuth/profile isolation
- [x] Seller/marketplace/profile scope binding
- [x] Runtime one-time owner approvals with replay prevention
- [x] Persistent mutation idempotency and ambiguous-write protection
- [x] Adaptive SP-API and Ads rate limiting
- [x] PII/RDT redaction and internal restricted-data handling
- [x] Evidence/audit digests
- [x] Durable encrypted report/feed/Data Kiosk job state
- [x] Durable SQS notification ingestion, retry and local DLQ state
- [x] Signed proactive notification webhook
- [x] Docker production packaging
- [x] Health/readiness/protected Prometheus metrics
- [x] Node 22/24 CI
- [x] Tool-surface duplicate/legacy-Ads/current-contract guard
- [x] 391 unique MCP tool surface with a 391-tool CI regression floor
- [x] Orders v2026-01-01
- [x] Listings PATCH/PUT safety and Product Type validation
- [x] Fulfillment Inbound v2024-03-20
- [x] AWD v2024-05-09
- [x] Services API v1
- [x] Messaging attachment upload workflow
- [x] Sponsored Products reads/writes with owner approval
- [x] Unified Ads eligibility/reporting integration

## Write verification

Completed or substantially covered:

- [x] Listings Items
- [x] Sponsored Products campaign/ad-group/keyword writes
- [x] Supply Sources
- [x] MCF create/update/cancel
- [x] AWD inbound/outbound/replenishment
- [x] A+ Content document/ASIN/approval workflows
- [x] Notifications destinations/subscriptions
- [x] Reports cancellation
- [x] Feeds cancellation and durable processing state
- [x] FBA Inbound direct writes via async operation status or authoritative GET
- [x] Easy Ship create/update read-back verification
- [x] Shipping v2 purchase response evidence and explicit pending cancellation
      semantics where no authoritative status GET exists
- [x] External Fulfillment package/invoice/label/process read-back verification

Remaining:

- [x] Finish authoritative postcondition verification for the remaining
      Services and helper mutations where Amazon exposes a reliable
      read-back/status operation. Services writes without a reliable same-shape
      read-back now return explicit pending evidence instead of claiming
      verified completion.
- [x] For reviewed operations whose effect is asynchronous or has no
      authoritative GET, return explicit pending/accepted evidence rather than
      claiming verified completion.

## Typed request schemas

- [x] Listings / Product Type driven validation
- [x] Sponsored Products writes
- [x] Messaging attachment actions
- [x] Supply Sources create/update/status
- [x] AWD core write bodies from official model contracts
- [x] Services API request bodies from official model contracts
- [x] External Fulfillment write bodies from official model contracts
- [x] Shipping v2 and Easy Ship request bodies
- [x] FBA Inbound direct-write helper bodies
- [x] CI allowlist for the eight remaining intentionally dynamic schema uses;
      Shipping v2 rate-specific `additionalInputs` is explicitly reviewed; new unreviewed `z.unknown()` MCP inputs fail CI

## Amazon Ads

- [x] Ads OAuth and regional profiles
- [x] Sponsored Products read/write core
- [x] Official Amazon Ads MCP client transport fixed (round 4); tool
      registrations disabled until server-side tool names are verified
      against the official tool catalog
- [x] CI guard against legacy Sponsored Brands /v2/hs endpoints
- [x] Add current Sponsored Brands management from Amazon's official Unified
      Ads API specification, including query/create/update/delete for
      campaigns, ad groups, ads and targets with approval/idempotency/read-back
      controls
- [x] Add the current Amazon-owned Sponsored Display v3 verified core subset:
      campaign/ad-group list+create, product-ad reads, target reads, manual
      audience-target create and audience taxonomy
- [ ] Extend Sponsored Display update/archive and seller-specific product-ad
      writes only after a current Amazon-owned contract is verified
- [ ] Add Ads sandbox/account integration tests for the configured advertiser
      profiles

## Certification and deployment

- [x] Optional live SP-API smoke-test harness
- [ ] Verify NA/EU/FE add-account OAuth callbacks and marketplace participation discovery with real seller accounts
- [ ] Run live/sandbox contract tests with the target Seller Central account,
      exact roles and target marketplaces
- [ ] Run Ads integration tests with the target Ads profiles
- [ ] Verify notification SQS IAM policy and delivery in the deployment account
- [ ] Verify owner approval issuance/consumption through the real MCP client
- [x] Verify restore procedure for encrypted persistent state
- [x] Implement distributed Postgres/Redis/KMS adapters and shared encrypted
      seller connections/client plans (PR #17; PostgreSQL integration CI only)
- [ ] Rehearse full legacy file-state migration (OAuth, Ads, jobs, events,
      seller families, plans and usage), backup restore and rollback
- [x] Reject Cloud Run startup with ephemeral file-backed tenant state;
      require `STATE_BACKEND=distributed` (configuration regression tests)
- [ ] Verify Cloud Run KMS/IAM, persistent state, cold-start/restart behavior
      and real MCP client session reinitialization
- [ ] Verify multi-instance MCP session routing; Cloud Run cookie affinity is
      best effort and is not `Mcp-Session-Id`-based routing
- [x] Add a dependency lockfile/reproducible dependency install before release
      tagging

## Release rule

No write capability is marked seller-account-certified until its required
Amazon role, schema, owner-approval policy, idempotency behavior, live/sandbox
contract test and postcondition evidence have all been validated.
