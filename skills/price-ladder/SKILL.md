---
name: price-ladder
description: Profit-optimal pricing for Amazon sellers via disciplined sequential price testing — finds the price that maximizes PROFIT (not revenue) per SKU, using margin data from Profit Truth and test discipline from the Experiment Engine. Use when the seller asks about pricing, discounts, or suspects they're leaving money on the table.
license: Apache-2.0
compatibility: Requires the TradeLodestar Amazon All-in-One MCP server with an authorized seller account. True A/B price testing is impossible on Amazon (one price per offer) — this skill uses sequential rung testing instead. Works best alongside profit-truth (margin data) and the experiment engine (test discipline).
metadata:
  version: 1.0.0
  owner: TradeLodestar
---

# Price Ladder — Find the Profit-Optimal Price

Lower price ≠ more profit. Every SKU has a profit curve: too high kills conversion, too low destroys margin. This skill climbs the ladder rung by rung until it finds the peak — the price that maximizes gross profit, not revenue.

## Use When

- Seller asks about pricing, discounts, "should I reduce price", or margin pressure.
- A WINNER SKU (per `profit-truth`) might be underpriced — leaving money on the table.
- A MARGINAL SKU needs a price decision with evidence, not gut feel.

## Don't Use When

- True A/B price testing is wanted — impossible on Amazon (one price per offer to everyone). Say so; offer the ladder instead.
- During festival peaks, active listing experiments, or major ad changes — conditions must be stable or the readings are noise.

## The Ladder

1. **Baseline (2 weeks)** — current price, units, conversion, gross profit/day, Buy Box holder. From `profit-truth`: current margin per unit.
2. **Pick rungs** — typically ±5% and ±10% around current price. One rung at a time. Seller approves the ladder before step 1.
3. **Climb one rung per 2–3 weeks** — stable conditions only: no festival, no coupon changes, no ad-mix changes, Buy Box held.
4. **Measure PROFIT per rung** — gross profit/day = (price − unit cost − fees) × units. Revenue is vanity here; the rung with the highest revenue is often NOT the most profitable.
5. **Estimate elasticity** — % change in units ÷ % change in price. Elastic (>1): volume responds strongly — lower rungs may win on profit. Inelastic (<1): buyers don't care much — higher rungs win.
6. **Declare the peak** — the rung with max gross profit/day becomes the new baseline. Re-test quarterly or when costs/competition shift.

## Stop Rules (revert immediately)

- Buy Box lost for >3 days at a rung — revert to baseline, the rung is invalid.
- Gross profit/day drops >20% vs baseline for a full week — revert, don't "wait it out".
- Margin per unit breaches the seller's floor — never test below the floor.

## Rules

- One SKU per ladder at a time (hero SKUs first). Parallel ladders on many SKUs = noise.
- Seller approves every rung change. Pricing moves money directly — no autopilot here.
- Never test during T-30 to T+7 of a festival (see `festival-autopilot`) — festival demand curves are not normal.
- Report the full curve at the end: every rung's profit/day, not just the winner. The curve is the asset — it informs future pricing instantly.

## Client Notes

- **Muse (Dhanasvi):** runs ladders as scheduled jobs; each rung change arrives as an approval request; weekly readings reported.
- **ChatGPT:** template in `price-ladder/chatgpt/` — monthly ladder planner + rung readings.

## Edge Cases

- **Buy Box not held at baseline:** fix Buy Box first (`growth-loop` Buy Box defense) — ladder readings are meaningless without it.
- **Thin traffic SKU:** rungs need 3–4 weeks each for signal; say so upfront.
- **Competitor reprices mid-test:** note the contamination; extend the rung or restart it.
