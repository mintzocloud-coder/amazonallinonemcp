# Release Completion Checklist

This file tracks the remaining work between the current production-oriented
implementation and a seller-account-certified release.

## Completed foundation

- [x] Seller Central OAuth and encrypted persistent sessions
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
- [x] Tool-surface duplicate/legacy-Ads guard
- [x] 200+ MCP tool surface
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

Remaining:

- [ ] Finish authoritative postcondition verification for every remaining
      consequential Shipping/Easy Ship/FBA Inbound/Services/External
      Fulfillment mutation where Amazon exposes a reliable read-back/status
      operation.
- [ ] For operations whose effect is asynchronous or has no authoritative GET,
      return explicit pending/accepted evidence rather than claiming verified
      completion.

## Typed request schemas

- [x] Listings / Product Type driven validation
- [x] Sponsored Products writes
- [x] Messaging attachment actions
- [x] Supply Sources create/update/status
- [ ] Replace remaining generic write bodies in AWD with official typed schemas
- [ ] Replace remaining generic write bodies in Services API with official typed
      schemas
- [ ] Replace remaining generic write bodies in External Fulfillment with
      official typed schemas
- [ ] Finish typed schemas for remaining Shipping/Easy Ship/FBA Inbound helper
      mutations where model-driven schemas are not already present

## Amazon Ads

- [x] Ads OAuth and regional profiles
- [x] Sponsored Products read/write core
- [x] Official Amazon Ads MCP eligibility
- [x] Official Amazon Ads MCP reporting
- [x] CI guard against legacy Sponsored Brands /v2/hs endpoints
- [x] Add current Sponsored Brands management from Amazon's official Unified
      Ads API specification, including query/create/update/delete for
      campaigns, ad groups, ads and targets with approval/idempotency/read-back
      controls
- [ ] Add current Sponsored Display / display-ads management only from current
      Amazon contracts
- [ ] Add Ads sandbox/account integration tests for the configured advertiser
      profiles

## Certification and deployment

- [x] Optional live SP-API smoke-test harness
- [ ] Run live/sandbox contract tests with the target Seller Central account,
      exact roles and target marketplaces
- [ ] Run Ads integration tests with the target Ads profiles
- [ ] Verify notification SQS IAM policy and delivery in the deployment account
- [ ] Verify owner approval issuance/consumption through the real MCP client
- [ ] Verify restore procedure for encrypted persistent state
- [ ] Add distributed Postgres/Redis/KMS adapters before active-active replicas
- [ ] Add a dependency lockfile/reproducible dependency install before release
      tagging

## Release rule

No write capability is marked seller-account-certified until its required
Amazon role, schema, owner-approval policy, idempotency behavior, live/sandbox
contract test and postcondition evidence have all been validated.
