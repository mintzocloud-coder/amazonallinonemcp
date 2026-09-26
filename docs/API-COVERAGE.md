# API Coverage

## Implemented foundation

- Orders API v2026-01-01 adapter
- Finances API v2024-06-19 listTransactions adapter
- Listings Items correct `patches[]` structure
- Listings PUT/PATCH validation preview support
- JSON_LISTINGS_FEED create-document/upload/create-feed workflow
- Marketplace -> NA/EU/FE routing
- Adaptive per-operation rate limiting using Amazon rate-limit response headers
- 401 refresh + bounded 429/5xx retries
- Approval policy, idempotency interface, audit/evidence primitives
- Notification ingestion/deduplication contract

## Implementation batches

- Sellers, Catalog Items, Product Type Definitions, Listings Restrictions
- FBA Inventory, Sales, Product Pricing, Product Fees
- Fulfillment Inbound v2024-03-20
- Reports + durable async jobs
- Data Kiosk
- Notifications subscription management + SQS/EventBridge worker
- Fulfillment Outbound/MCF
- Shipping API v2 / Easy Ship / External Fulfillment
- Supply Sources, FBA Inbound Eligibility
- Messaging + Uploads
- A+ Content, Solicitations
- Seller Wallet, AWD, Replenishment
- Amazon Ads using the same policy/rate-limit/audit layers

This file is updated as modules are completed. No capability should be described as production-ready until its integration tests and write verification path are complete.
