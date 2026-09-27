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

## Agent Skills

This repo ships [Agent Skills](https://modelcontextprotocol.io/docs/develop/build-with-skills) (`skills/*/SKILL.md`) — workflow knowledge that teaches AI agents *when and how* to use these MCP tools, complementing the tool schemas (which describe *what* each tool does):

| Skill | Purpose |
|---|---|
| `amazon-seller-ops` | Daily seller operations: inventory, orders, listings, pricing, FBA, ads. Read → analyze → recommend → approve → execute. |
| `competitor-research` | Legal competitor intelligence (`competitor_*` tools): current BSR, Featured Offer signals, offer counts, prospective history. Explicitly does **not** claim keyword rank at scale or review velocity — those return "unavailable" honestly. |
| `ceo-mode` | Autonomous seller-account operation: one-time setup interview (goals, thresholds, approval boundaries), then scheduled monitoring loops, proactive alerts, and approval-gated actions. Works with Muse directly and via ChatGPT Scheduled Tasks — see `ceo-mode/` for ready-to-paste task templates. |
| `growth-loop` | Autonomous sales growth — the attack layer above CEO Mode. Weekly compounding flywheel: harvest converting search terms from your own ad data → listing rewrites → organic rank → lower ACOS → reinvest. Plus ad-waste killing, Buy Box defense, never-stockout and review engine. All changes are proposals; you approve. See `growth-loop/`. |
| `profit-truth` | Per-SKU true profitability — the profit waterfall: revenue minus referral fees, FBA/fulfillment fees, attributed ad spend, returns cost. Ranks every SKU as WINNER / MARGINAL / LOSER / UNKNOWN with fix-or-kill proposals. Monthly deep-dive + weekly margin guard templates. See `profit-truth/`. |
| `festival-autopilot` | Marketplace-aware festival readiness — detects WHICH marketplace (IN/US/UK/AE) first, loads that region's festival calendar (`festivals.yaml`), resolves exact dates at runtime (never from memory), then runs a T-60 → T+7 countdown: stock ramp, deal deadlines, listing refresh, ad ramp, Buy Box defense, returns watch. See `festival-autopilot/`. |
| `unified-command` | Cross-marketplace command for Amazon + Flipkart sellers — one consolidated P&L, price parity guard (with margin shown on both sides — fee structures differ), and velocity-based stock-split allocation. Needs both MCP servers. See `unified-command/`. |
| `price-ladder` | Profit-optimal pricing via disciplined sequential testing (true A/B price testing is impossible on Amazon) — finds the price maximizing gross profit/day, with stop rules and elasticity estimates. Works with profit-truth margins. See `price-ladder/`. |
| `return-forensics` | Return root-cause analysis — clusters return reasons, maps each to the fix (listing rewrite, size chart, image correction, or supplier flag), drafts fixes into the growth loop / experiment engine, verifies reduction in 4 weeks. See `return-forensics/`. |
| `whatsapp-ceo` | SPECIFICATION (Phase 2) — CEO Mode over WhatsApp: message routing, quiet hours, rate limits, and safe approval flows (code + explicit APPROVE; ambiguity = no action). Build blueprint for the hosted scheduler + WhatsApp Business API. See `whatsapp-ceo/`. |
| `competitor-radar` | Early-warning radar — seller-count spikes, Buy Box changes, new competitor launches, price-war formation detection from authorized signals, with a response playbook per threat. See `competitor-radar/`. |
| `aplus-creative` | A+ Content + creative briefs per SKU — module plan, claim-safe copy, and shot-by-shot image briefs from buyer reviews and competitor gaps. Briefs feed the AI Product Shoot service; new A+ ships as Version B in the experiment engine. See `aplus-creative/`. |

Skills follow the open Agent Skills format (YAML frontmatter `name` + `description`, kebab-case names matching directory names, progressive disclosure). `tests/skills.test.ts` validates the format on every run.
