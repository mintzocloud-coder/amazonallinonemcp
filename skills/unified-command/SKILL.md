---
name: unified-command
description: Cross-marketplace command center for sellers on Amazon + Flipkart — one consolidated P&L, price parity guard across marketplaces, and smart stock-split allocation. Use when the seller operates on both Amazon and Flipkart, asks about combined profitability, price mismatches, or where to put inventory.
license: Apache-2.0
compatibility: Requires BOTH the TradeLodestar Amazon All-in-One MCP server AND the Flipkart All-in-One MCP server, each with an authorized seller account. Fee structures differ per marketplace — margins are computed per marketplace, never assumed equal.
metadata:
  version: 1.0.0
  owner: TradeLodestar
---

# Unified Command — Amazon + Flipkart, One View

Sellers running both marketplaces fly half-blind: two dashboards, two fee structures, no combined truth. This skill merges them into one command view with three jobs: **one P&L, price parity, stock split.**

## Use When

- Seller operates on Amazon AND Flipkart (India).
- Questions about combined profitability, "where am I actually making money".
- Price mismatches across marketplaces; inventory allocation decisions.

## Don't Use When

- Only one marketplace connected — say which is missing instead of faking a unified view.
- Cross-country (e.g. amazon.com + amazon.in) — currency/FX and fee regimes differ too much for one table; report separately.

## The Three Jobs

### 1. One P&L

- Per marketplace per SKU: revenue, marketplace fees, fulfillment, ad/marketing spend, returns cost (same waterfall as `profit-truth`, run per marketplace).
- Consolidated table: SKU × (Amazon P&L | Flipkart P&L | Combined). Currency: ₹ throughout for India; label currency on every number.
- **Channel verdicts:** where is this SKU actually profitable? Common finding: profitable on one, bleeding on the other — that's the decision the seller couldn't see before.
- Never net off different currencies; never assume Flipkart fees = Amazon fees.

### 2. Price Parity Guard

- Same SKU listed on both: compare selling prices weekly.
- Flag gaps above the seller's threshold (default: 5%): customers WILL find the cheaper listing, and the expensive channel's conversion dies.
- Propose alignment — but price parity ≠ margin parity: show margin on BOTH sides at the proposed price (fee structures differ). The seller picks: match price, or accept the gap deliberately (e.g. premium positioning on Amazon).
- Watch for MAP/brand-policy conflicts if the seller has distribution rules.

### 3. Stock Split Optimizer

- Total cover across both marketplaces vs per-marketplace velocity.
- Allocate replenishment by velocity share (where it sells fastest, it stocks deepest).
- **Critical alert:** one marketplace stocked out while the other has 30+ days cover — that's a transfer/replenishment failure, not a demand problem.
- Festival mode: pre-peak, overweight the marketplace with the bigger sale event (Big Billion Days vs Great Indian Festival — resolve which matters more for the seller's categories).

## Rules

- Both MCP servers required; if one is unreachable, report single-marketplace view and label it clearly.
- Every number labeled with marketplace + currency + actual/estimate.
- Reallocation/stock-transfer proposals need seller approval — moving physical inventory is expensive and slow.
- Delisting from one marketplace is a strategic call: propose with the combined-P&L evidence, seller decides.

## Client Notes

- **Muse (Dhanasvi):** weekly unified review as a scheduled job; parity breaks and stockout-mismatch alerts fire immediately.
- **ChatGPT:** template in `unified-command/chatgpt/` — needs both MCP servers connected to the task.

## Edge Cases

- **Same SKU, different listing quality per marketplace:** parity isn't just price — flag when one marketplace's listing is clearly weaker (feeds `growth-loop`).
- **Flipkart-only or Amazon-only SKUs:** report as single-channel; don't force comparisons.
- **New marketplace entry:** 4–6 weeks of data before verdicts; until then, track only.
