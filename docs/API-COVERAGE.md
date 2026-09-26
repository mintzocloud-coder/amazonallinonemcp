# API Coverage

## Current MCP surface

The repository currently registers **200+ unique MCP tools** across SP-API and
Amazon Ads with a CI guard that fails on duplicate tool names or accidental
reintroduction of legacy Sponsored Brands v2/hs endpoints.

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
- Official Amazon Ads MCP eligibility tools
- Official Amazon Ads MCP unified reporting create/retrieve workflows

Deliberately not copied from older open-source servers:

- Sponsored Brands legacy `/v2/hs/*` management endpoints. Amazon now
  documents Sponsored Brands v4 capabilities; CI prevents accidental use of
  legacy v2/hs paths.

Sponsored Brands v4 is treated as a migration source, not the new management
target. New Sponsored Brands management uses Amazon's current Unified Ads API
(`/adsApi/v1/`) from the official Amazon migration OpenAPI specification.
Legacy `/v2/hs/*` paths remain prohibited by CI.

Sponsored Display / display-ads management remains a separate current-contract
workstream. Existing `/sd/*` capabilities must only be added where current
Amazon documentation still confirms the operation; no legacy community schema
is copied blindly.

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

## Remaining production work

- Current Sponsored Display / display-ads management from verified current
  Amazon Ads contracts
- Strong typed request schemas for remaining generic `body: unknown`
  operations
- Postcondition/read-back verification coverage for every consequential write
  family
- Live sandbox/integration certification for the exact target seller account,
  roles and marketplaces
- Distributed persistence/KMS adapters before active-active multi-instance
  deployment

A capability is not considered production-certified for a seller account until
its Amazon roles, credentials, required approvals, live/sandbox contract tests
and post-write verification have been configured and validated.
