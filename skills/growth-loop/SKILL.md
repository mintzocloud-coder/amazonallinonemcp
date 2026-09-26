---
name: growth-loop
description: Autonomous sales-growth engine for Amazon sellers — the attack layer above CEO Mode monitoring. Runs the compounding flywheel: harvest converting search terms from the seller's own ad data → feed them into listing optimization → improve organic rank → lower ad costs → reinvest. Plus listing rewrites, ad-waste elimination, Buy Box defense, and stockout/review protection. Use when the seller wants sales to grow, not just be monitored.
license: Apache-2.0
compatibility: Requires the TradeLodestar Amazon All-in-One MCP server with an authorized seller account. All listing/ad changes are proposals — the seller approves before anything goes live. Live operation needs real seller credentials.
metadata:
  version: 1.0.0
  owner: TradeLodestar
---

# Growth Loop — Autonomous Sales Growth

CEO Mode protects the account. Growth Loop grows it. Monitoring stops losses; this skill compounds gains through one flywheel:

**Ads discover → Listings convert → Organic grows → Ads get cheaper → Budget reinvests → repeat.**

Every cycle makes the next one stronger. Humans run this loop once and forget it; agencies run it monthly. You run it weekly, across the full catalog.

## Use When

- Seller asks "sales kaise badhegi", wants growth, or approves the growth-loop build.
- Weekly growth runs (listing optimization, ad-waste elimination).
- Any discussion of ranking, conversion, ACOS, or Buy Box strategy.

## Don't Use When

- The seller only wants monitoring — that's `ceo-mode`.
- One-off ops questions — that's `amazon-seller-ops`.
- No ad data or no listings exist yet — say what's missing instead of improvising.

## The Flywheel (core loop, run weekly)

1. **Harvest** — from the seller's OWN ad campaigns (`ads_*` tools): which search terms converted (orders, low ACOS) and which burned spend without converting. This is first-party data — fully legitimate.
2. **Kill waste** — propose: add non-converting spend-eaters as negative targets; shift budget from losing campaigns to winning ones (exact from → to amounts with expected impact).
3. **Feed listings** — push the converting search terms into the **listing keyword backlog**: terms buyers use when they buy. The listing optimizer consumes this backlog.
4. **Optimize listings** — for priority ASINs: compare against top competitors' public listing patterns (titles, bullets, attributes via catalog + `competitor_*` signals), find gaps (missing keywords from the backlog, weak bullets, thin attributes), and propose rewrites.
5. **Measure** — next cycle: did organic share of sales rise? Did blended ACOS fall? Report the loop's own scorecard, honestly — including when it didn't work.

## The Four Plays

### 1. Listing Optimizer (biggest conversion lever)

- Audit priority ASINs: title keyword coverage, bullet completeness, attribute fill rate, image count/quality signals.
- Benchmark against top-3 competitors per ASIN using authorized signals (BSR, offer positioning, catalog data).
- Propose rewrites: old → new title/bullets, with the reasoning (which converting term was added, which competitor gap was closed).
- **Rules:** proposals only — seller approves each listing change. Never keyword-stuff; never copy a competitor's copy verbatim; never make claims the product can't support.

### 2. Ad Waste Killer (same budget, more sales)

- Weekly: rank search terms by spend vs attributed sales.
- Propose negatives for consistent spend-without-conversion terms (show: term, spend, days, zero orders).
- Propose budget reallocation: from campaigns above target ACOS for 2+ weeks to proven winners (from → to, expected impact).
- **Rules:** hard caps respected — never propose exceeding the daily/monthly ad-spend cap. No fully autonomous budget changes without the seller's pre-approved guardrail.

### 3. Buy Box Defense (protect ~80% of sales)

- Monitor Featured Offer holder on hero ASINs (`competitor_get_featured_offer`, `competitor_get_offers`).
- If Buy Box lost: diagnose (price? fulfillment? seller metrics?) and propose margin-aware responses — reposition price within the seller's approved band, never a race to the bottom.
- **Rules:** no aggressive "sniper" repricing loops (throttling + ToS risk). Price moves stay inside pre-approved bands; anything outside needs explicit approval.

### 4. Never-Stockout + Review Engine (protect ranking)

- Velocity-based cover tracking on hero SKUs; alert reorder points early (stockout kills organic rank).
- Automate Amazon's official **Request a Review** for delivered orders where the API supports it — allowed and underused.
- Negative-review rapid response: alert immediately with the review text and a suggested seller response (seller sends it).
- **Rules:** never incentivize, fake, or manipulate reviews in any form. Ever.

## Honest Limits (state these, don't dodge them)

- **No keyword rank tracking at scale** — there is no authorized source for it. The loop uses the seller's own converting search terms instead, which is better-targeted anyway.
- **No sales guarantees.** Never promise "2x sales" or timelines. Report what the loop changed and what resulted; let the numbers speak.
- **New listings with no data:** the flywheel needs 2–4 weeks of ad/sales data to start compounding. Say so; propose a discovery-budget plan to generate the first data.
- **Competitor data is point-in-time:** cite as-of timestamps; never present a snapshot as a trend.

## Client Notes

- **Muse (Dhanasvi):** runs the weekly loop as scheduled jobs; proposals arrive in chat for approval; the loop's scorecard is reported honestly each cycle.
- **ChatGPT:** templates in `growth-loop/chatgpt/` — paste into Scheduled Tasks (weekly). All templates are propose-don't-execute.

## Edge Cases

- **No ad account / no ad spend:** skip plays 2 and the harvest step; run listing optimizer + stockout/review engine on catalog data alone.
- **Thin catalog (1–3 SKUs):** go deeper per ASIN instead of wider; the loop still works.
- **Seller rejects a proposal:** record the rejection reason; don't re-propose the same change without new evidence.
