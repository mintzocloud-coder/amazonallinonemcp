# API Coverage

## Implemented and wired to MCP

### Commerce, catalog, listing and inventory
- Orders API v2026-01-01: search/get with includedData
- Catalog Items v2022-04-01
- Listings Items v2021-08-01: get/search/PUT/PATCH/delete
- Correct `patches[]` semantics and VALIDATION_PREVIEW default
- Product Type Definitions + enforced listing schema lookup
- Listings Restrictions including `productType`
- JSON_LISTINGS_FEED upload/submit/list/get/cancel/document
- FBA Inventory summaries
- Sales order metrics
- Product Pricing v2022-05-01 batch competitive/featured-offer flows
- Product Fees v0
- Customer Feedback v2024-06-01 review topics/trends
- Sellers marketplace participations/account

### Finance and analytics
- Finances v2024-06-19 transactions
- Finances Invoices v2026-06-25
- Seller Wallet read-only account/balance/transactions
- Reports v2021-06-30 list/create/get/cancel/document
- Seller-scoped durable report jobs
- Data Kiosk query create/get/list
- Replenishment metrics

### Fulfillment and shipping
- Fulfillment Inbound v2024-03-20 full domain lifecycle:
  plans, items, shipments, packing, placement, transportation, prep,
  compliance, tracking, labels, delivery windows and async operations
- FBA Inbound Eligibility
- Fulfillment Outbound / MCF preview/create/get/update/cancel/return/tracking
- Merchant Fulfillment / Buy Shipping v0 with internal short-lived RDT handling
- Shipping API v2: rates, purchase/direct-purchase/one-click, tracking,
  documents, cancel, additional-input schemas and carrier-account helpers
- Easy Ship v2022-03-23: handover slots, get/create/update/bulk package flows
- AWD inventory/inbound shipment reads
- Supply Sources
- External Fulfillment v2024-09-11 verified shipment/inventory/return operations

### Engagement and events
- Messaging action discovery and guarded action execution
- Solicitations action discovery and guarded action execution
- A+ Content search/create/update/ASIN relations/approval submission
- Notifications subscriptions with `filterExpression`
- Grantless Notifications destinations using `sellingpartnerapi::notifications`
- Notification ingestion fingerprint/deduplication primitive
- Upload destination adapter

## Production safety foundation

- Seller Central OAuth for remote Streamable HTTP MCP
- Encrypted persistent OAuth/session store
- Marketplace participation binding per authenticated seller
- NA/EU/FE marketplace endpoint routing
- Operation-specific adaptive rate limiting using Amazon response headers
- LWA 401 refresh and bounded retry/backoff
- No blind retry of ambiguous non-idempotent writes
- Persistent duplicate/ambiguous mutation ledger
- Runtime owner approval tokens bound to tool + seller + marketplace
- One-time approval replay prevention
- Default MCP response PII/secret redaction
- Internal RDT broker; raw RDT never returned through MCP
- Durable append-only request evidence/audit records using digests, not raw payloads
- Listing write read-back verification
- CI on Node 22 and Node 24

## Deliberately not exposed yet

- Seller Wallet money-transfer initiation: requires the dedicated signing/WAC
  controls and must not be exposed as a generic LLM write.
- Raw restricted PII/RDT material: remains internal.
- Sandbox-only External Fulfillment mutation helpers are not part of the
  production tool surface.

## Remaining implementation work

- Amazon Ads API: separate Ads OAuth/profile/account boundary and Ads tool families
- Persistent notification receiver/worker for SQS/EventBridge with durable event store
- Durable Data Kiosk / Feed polling jobs and result materialization
- Uploads + Messaging attachment end-to-end MCP workflow
- Postcondition verification for every high-risk write family, not only Listings
- Strong request schemas for remaining generic `body: unknown` write operations
- Sandbox/integration contract tests against configured Amazon developer accounts
- Production persistence adapters (Postgres/Redis/KMS or equivalent) for multi-instance deployments
- Metrics/health telemetry and structured operational alerts

No capability should be called production-ready until its required Amazon roles,
credentials, sandbox/integration tests, approval policy and post-write verification
have been configured for the target seller account.
