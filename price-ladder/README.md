# Price Ladder — Profit-Optimal Pricing

Lower price ≠ more profit. Price Ladder finds each hero SKU's profit peak via disciplined sequential testing (true A/B price testing is impossible on Amazon — one price per offer).

## How it works

1. Baseline 2 weeks: price, units, conversion, gross profit/day, Buy Box.
2. Seller approves a 4-rung ladder (±5%, ±10%) with a margin floor.
3. One rung per 2–3 weeks, stable conditions only.
4. Measure **gross profit/day per rung** — not revenue.
5. Declare the peak; bank the full curve + elasticity estimate; re-test quarterly.

## Stop rules

Buy Box lost >3 days → revert. Profit/day down >20% a full week → revert. Margin floor breached → never go there.

## For Muse (Dhanasvi)

Ladders run as scheduled jobs; every rung change is an approval request; weekly readings reported against baseline.

## For ChatGPT

Monthly Scheduled Task from `price-ladder/chatgpt/monthly-price-ladder.md` — proposes the next ladder, reports rung readings, declares the peak.

## Honest limits

- No ladder during festival peaks or concurrent listing experiments — readings would be noise.
- One SKU at a time; thin-traffic SKUs need longer rungs.
- Competitor repricing mid-test = contamination — flagged, rung extended or restarted.
- Pricing moves money directly: the seller approves every rung. No autopilot on price.
