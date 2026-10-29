# API Coverage

## Current MCP surface

The repository currently registers **391 unique MCP tools** across SP-API and
Amazon Ads. CI fails on duplicate tool names, a surface regression below 391
tools, accidental reintroduction of legacy Sponsored Brands v2/hs endpoints,
new unreviewed generic MCP input schemas, or unreviewed Sponsored Display
mutation methods.

### Commerce, catalog, listing and inventory

- Orders API v2026-01-01: search/get with current includedData model
- Catalog Items v2022-04-01
- Listings Items v2021-08-01: get/search/PUT/PATCH/delete
- Correct `patches[]` semantics and VALIDATION_PREVIEW support
- Product Type Definitions + listing schema lookup/validation
- Listings Restrictions including productType
- JSON_LISTINGS_FEED upload/submit/list/get/cancel/document
- Durable JSON Listings Feed jobs
- FBA Inventory summaries
- Sales order metrics
- Product Pricing v2022-05-01
- Product Fees
- Customer Feedback v2024-06-01
- Sellers marketplace participations/account

### Finance and analytics

- Finances v2024-06-19 transactions
- Finances Invoices v2026-06-25
- Seller Wallet read-only accounts/balances/transactions
- Reports v2021-06-30 list/create/get/cancel/document
- Seller-scoped durable report jobs
- Data Kiosk create/get/list + durable query jobs
- Replenishment offer and selling-partner metrics

### Fulfillment, logistics and services

- Fulfillment Inbound v2024-03-20 lifecycle:
  plans, items, shipments, packing, placement, transportation, prep,
  compliance, tracking, labels, delivery windows and async operations
- FBA Inbound Eligibility
- Fulfillment Outbound / MCF preview/list/get/create/update/cancel/return/tracking
- Merchant Fulfillment / Buy Shipping v0 with internal short-lived RDT handling
- Shipping API v2: rates, purchase/direct purchase/one-click, tracking,
  documents, cancel, additional-input schemas and carrier-account helpers
- Easy Ship v2022-03-23
- AWD v2024-05-09 full verified lifecycle including inbound, outbound,
  replenishment, eligibility, shipment labels and transport updates
- Supply Sources lifecycle
- External Fulfillment v2024-09-11 shipment/inventory/return operations
- Services API v1: service jobs, appointments, capacity, schedules,
  reservations, appointment slots and document upload destinations

The External Fulfillment Location v2026-07-30 model currently exposes only
`createSandboxLocation`; it is intentionally excluded from the production MCP
surface.

### Engagement and events

- Messaging action discovery and guarded action execution
- Uploads -> Messaging attachment workflow for Amazon-advertised attachment
  actions, with strict schemas and owner approval
- Solicitations action discovery and guarded action execution
- A+ Content search/get/create/update/ASIN relations/approval submission
- Notifications subscriptions with filterExpression
- Grantless Notifications destinations
- Durable SQS notification ingestion with fingerprint deduplication
- Encrypted event store, retries, local dead-letter state and optional
  PII-redacted HMAC-signed proactive webhook delivery

### Amazon Ads

Implemented:

- Separate Amazon Ads OAuth/session boundary
- Regional NA/EU/FE profile discovery
- Sponsored Products campaign/ad-group/keyword/target/product-ad reads
- Approval-gated Sponsored Products campaign/ad-group/keyword writes
- Persistent mutation idempotency and read-back verification for SP writes
- Sponsored Brands current Unified Ads API management on `/adsApi/v1/`:
  campaign, ad-group, ad and target query/create/update/delete
- Strict Sponsored Brands creative creation for auto/manual collection,
  product collection, video/brand video, store spotlight and brand gallery
- Sponsored Brands keyword/product/product-category/theme target creation
- One-time owner approvals, mutation idempotency and exact-ID read-back
  verification for Sponsored Brands writes
- Official Amazon Ads MCP client with verified transport (regional endpoints,
  standard JSON-RPC `tools/call`); tool registrations DISABLED pending
  verification of the exact server-side tool names (open beta, volatile
  surface) — see src/mcp/register-ads.ts
- Sponsored Display v3 verified current-contract subset:
  campaign list/create, ad-group list/create, product-ad reads, target reads,
  manual audience-target creation and SD audience-taxonomy reads
- Sponsored Display creates use one-time owner approval, mutation idempotency
  and post-create read-back verification
- Amazon Marketing Cloud (AMC) clean-room analytics: workflow
  create/list/get/update/delete and schedule create/list/get/update against
  officially verified `/amc/reporting/{instanceId}/...` endpoints, plus
  audience terms-status and audience-metadata reads. AMC requires a provisioned
  instance and advertiser access (India is in Amazon's published AMC
  availability list); workflow executions and audience writes are deliberately
  withheld — see docs/ADS-CONTRACT-SOURCES.md
- Amazon Marketing Stream subscription management (create/list/get/update via
  `/streams/subscriptions`); no dataset-discovery or event-pull endpoints exist
  in the official contract — Stream is push-based to the tenant's SQS/Firehose

Deliberately not copied from older open-source servers:

- Sponsored Brands legacy `/v2/hs/*` management endpoints. Amazon now
  documents Sponsored Brands v4 capabilities; CI prevents accidental use of
  legacy v2/hs paths.

Sponsored Brands v4 is treated as a migration source, not the new management
target. New Sponsored Brands management uses Amazon's current Unified Ads API
(`/adsApi/v1/`) from the official Amazon migration OpenAPI specification.
Legacy `/v2/hs/*` paths remain prohibited by CI.

Sponsored Display / display-ads support is implemented only for the subset
verified from Amazon's current Amazon-owned Ads API Postman contract. The
current implementation intentionally withholds campaign/ad-group/target
update/archive and seller-specific product-ad writes until a current
Amazon-owned mutation contract is verified. See
`docs/ADS-CONTRACT-SOURCES.md` for provenance and the withheld-operation rule.

## Production safety foundation

- Seller Central OAuth for remote Streamable HTTP MCP
- Encrypted persistent Seller Central and Ads OAuth/session stores
- Encrypted durable job and notification-event stores
- Seller/marketplace/profile scope binding
- NA/EU/FE marketplace and Ads routing
- Operation-specific adaptive rate limiting
- LWA 401 refresh and bounded retry/backoff
- No blind retry of ambiguous non-idempotent writes
- Persistent duplicate/ambiguous mutation ledger
- Runtime one-time owner approval tokens bound to tool + seller + resource scope
- Approval replay prevention
- Default MCP response PII/secret redaction
- Internal RDT broker; raw RDT never returned through MCP
- Append-only evidence/audit digests rather than raw request payloads
- Listing and Sponsored Products write read-back verification
- Durable SQS notification processing
- Health, readiness and protected Prometheus metrics
- Docker packaging with non-root/read-only runtime
- CI on Node 22 and Node 24
- Optional live SP-API integration smoke suite

## Deliberately not exposed

- Seller Wallet money-transfer initiation: requires dedicated signing/WAC
  controls and must not be exposed as a generic model write.
- Raw restricted PII/RDT material.
- Sandbox-only External Fulfillment Location creation.
- Amazon DSP campaign management: access requires self-service DSP with
  advertiser consent beyond standard Ads API approval, and no exact official
  DSP method + path contract was verifiable — documented in
  docs/ADS-CONTRACT-SOURCES.md as a future lead.
- AMC workflow executions (on-demand runs) and AMC audience writes: official
  paths referenced but exact request contracts not verifiable — see
  docs/ADS-CONTRACT-SOURCES.md.

## Remaining production work

- Extend Sponsored Display / display-ads beyond the verified current-contract
  subset only when Amazon-owned update/archive and seller-specific creative
  contracts are available
- The remaining eight `z.unknown()` MCP schema uses are reviewed dynamic
  contracts (Product Type/JSON Listings Feed, notification filters,
  rate-specific Shipping v2 additional inputs, and Amazon-owned Ads MCP/report
  payloads); CI rejects new unreviewed uses
- Services job mutations with reliable service-job read-back are verified;
  Services resource/reservation writes without an authoritative same-shape GET
  return explicit pending evidence rather than claiming completion
- Live sandbox/integration certification for the exact target seller account,
  roles and marketplaces
- Live migration, KMS/IAM, restart/rollback and session-routing verification
  before Cloud Run production deployment; Postgres/Redis/KMS adapters exist,
  but process-local MCP transports are not yet certified for active-active

A capability is not considered production-certified for a seller account until
its Amazon roles, credentials, required approvals, live/sandbox contract tests
and post-write verification have been configured and validated.
