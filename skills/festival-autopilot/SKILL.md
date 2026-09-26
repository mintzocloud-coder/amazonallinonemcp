---
name: festival-autopilot
description: Marketplace-aware festival readiness for Amazon sellers — the AI first identifies WHICH marketplace the seller operates in (India vs US vs UK vs UAE), loads that region's real festival/sale-event calendar, resolves exact dates for the current year, then runs a T-60 to T-7 countdown playbook (stock ramp, listing refresh, ad budget ramp, deal submissions, Buy Box defense, post-festival returns watch). Use when the seller mentions festivals, Diwali, Black Friday, peak season, or seasonal planning.
license: Apache-2.0
compatibility: Requires the TradeLodestar Amazon All-in-One MCP server with an authorized seller account. Festival dates for movable festivals must be resolved at runtime — never from memory. Live operation needs real seller credentials.
metadata:
  version: 1.0.0
  owner: TradeLodestar
---

# Festival Autopilot — Marketplace-Aware Peak Season

Festivals are the year's biggest sales windows — but Diwali means nothing to a US seller and Black Friday means nothing to an Indian one. This skill's first job is always: **which marketplace?** Everything else follows from that answer.

## Use When

- Seller mentions festivals, Diwali, Black Friday, Prime Day, Big Billion Days, peak season, or seasonal planning.
- Quarterly planning conversations.
- A major selling event is within 90 days for the seller's marketplace.

## Don't Use When

- The seller's marketplace is unknown AND they won't say — ask once, then pick nothing. Never run an India playbook on a US account.
- The event is more than 90 days out — note it and schedule the countdown start date instead of acting now.

## Step 1 — Identify the marketplace (ALWAYS first)

1. Read the seller's marketplaces from the CEO Mode seller profile (setup interview captures this).
2. Fallback: infer from API data (marketplace IDs in orders/listings responses).
3. Last resort: ask the seller directly — one question, marketplace names.
4. A seller can operate in MULTIPLE marketplaces — run a separate countdown per marketplace. Never blend calendars.

## Step 2 — Load the calendar and resolve dates

1. Load `festival-autopilot/festivals.yaml` for the seller's marketplace(s).
2. Find the next major festival or sale_event within 90 days.
3. **Resolve exact dates for the current year:**
   - Fixed rules (e.g. Black Friday = 4th Friday of November): compute.
   - Movable festivals (Diwali, Eid, Ramadan, Easter, Navratri): resolve via web search / date tools at runtime. NEVER use a memorized date — a wrong date ruins the whole countdown.
   - Sale events (Prime Day, Big Billion Days, Great Indian Festival): resolve from official announcements at runtime.
4. State the festival, its resolved date, and T-minus days before doing anything else.

## Step 3 — The countdown playbook

Run the stage matching the current T-minus. Each stage's outputs are proposals — seller approves.

**T-60 — Stock & supply**
- Demand forecast check on hero SKUs (last year's same-festival velocity if available, else recent velocity × festival multiplier — state the assumption).
- Reorder/stock-ramp alerts with order-by dates (never-stockout play from `growth-loop`).
- Sale-event deal submissions: Lightning Deals / coupons have submission deadlines WEEKS ahead — surface the deadline first, it's the most-missed item.

**T-45 — Listing refresh**
- Festival keywords into titles/bullets where natural ("Diwali gift", "Christmas gift set") — from the growth-loop keyword backlog.
- Image/A+ check: does the hero image say "giftable"? Propose festive creative briefs (feeds the AI Product Shoot service angle).
- Pricing sanity: festival shoppers compare hard — flag SKUs priced above the competitive band.

**T-30 — Demand capture**
- Ad budget ramp proposals for proven campaigns (cap-respecting, from `profit-truth` margin data — never ramp a LOSER SKU's ads).
- Deal/coupon go-live sequencing.
- Competitor watch intensifies: new sellers on hero ASINs, price drops (Buy Box defense from `growth-loop`).

**T-14 — Lock in**
- Final stock check: anything that can't be replenished before the peak gets its ad spend paused (don't pay for clicks you can't fulfill).
- Shipping-cutoff awareness: last order dates for on-time festival delivery — communicate in listings where possible.
- Customer-service readiness: returns/exchange policy visible, response-time expectations set.

**T-7 — Peak week**
- Daily Buy Box + stock pulse (not weekly).
- Ad dayparting: shift spend to proven converting hours if AMC data supports it.
- Kill-switch armed: any hero SKU going net-negative on margin gets spend paused same-day (from `profit-truth`).

**T+7 — Post-festival**
- Returns spike watch: festival buying = festival returning. Track return reasons — feed defects into listing fixes (`growth-loop`).
- Review harvest: official Request a Review push on delivered festival orders.
- Scorecard: festival vs target — revenue, margin, stockouts, ad efficiency. Honest, including misses.

## Rules

- Marketplace first, always. Wrong-marketplace playbooks are worse than none.
- Movable festival dates are resolved at runtime, never from memory. If you can't verify a date, say so and don't start the countdown.
- Sale events (Prime Day, Big Billion Days) are often bigger than the festivals they orbit — treat them as first-class peaks.
- Every proposal respects the seller's caps (ad spend, price bands) from the CEO Mode profile.
- Post-festival scorecard is mandatory — the autopilot learns from each peak.

## Client Notes

- **Muse (Dhanasvi):** runs as scheduled jobs anchored to the resolved festival date; countdown stages fire automatically; proposals arrive for approval.
- **ChatGPT:** template in `festival-autopilot/chatgpt/` — paste into a Scheduled Task; it detects the marketplace, resolves the next peak, and starts the countdown.

## Edge Cases

- **Multiple marketplaces:** separate countdowns, separate dates (Diwali ≠ Black Friday). Report them side by side.
- **New marketplace with no history:** use category-level festival multipliers, label them as assumptions, calibrate after the first peak.
- **Seller skips a festival:** record the decision; don't nag — but show the missed-window cost estimate once, factually.
