# Amazon All-in-One MCP

Private production-oriented MCP server for Amazon Selling Partner API (SP-API) and Amazon Ads.

This repository is being built as a clean-room implementation informed by the current Amazon developer documentation and an audit of existing open-source Amazon MCP projects. It is **not** a wholesale copy of another repository.

## Design goals

- Current Amazon API versions first (Orders v2026-01-01, Finances v2024-06-19)
- Correct Listings Items patch semantics and VALIDATION_PREVIEW
- Marketplace-aware NA/EU/FE endpoint routing
- Operation-aware adaptive rate limiting
- Durable OAuth/session abstractions with encrypted token storage
- Explicit read / reversible-write / high-risk-write policy gates
- Idempotency and action audit ledger
- Read-back verification after writes
- PII-aware logging and output redaction
- Async jobs for reports, feeds, and other long-running workflows
- End-to-end JSON_LISTINGS_FEED upload + processing pipeline
- Event-driven notifications ingestion
- Strong TypeScript schemas, tests, and CI

## Initial architecture

```
MCP client
  -> MCP tool layer
  -> Policy / approval / idempotency
  -> Domain services
  -> Operation-aware Amazon client
  -> Marketplace region router
  -> LWA token manager
  -> Amazon SP-API

Long-running work
  -> Durable job store
  -> Worker
  -> Amazon Reports / Feeds / Notifications
  -> Evidence + audit ledger
```

## Status

Active build. Do not use against a production Seller Central account until the safety gates, credentials, and sandbox/integration tests are configured and verified.

See `docs/ARCHITECTURE.md`, `docs/API-COVERAGE.md`, and `docs/SECURITY.md`.
