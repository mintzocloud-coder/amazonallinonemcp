---
name: profit-truth
description: Per-SKU true profitability intelligence for Amazon sellers — the profit waterfall: revenue minus referral fees, FBA/fulfillment fees, attributed ad spend, and returns cost. Exposes which SKUs actually make money and which silently lose it. Use when the seller asks about margins, profitability, pricing decisions, or which products to keep, fix, or kill.
license: Apache-2.0
compatibility: Requires the TradeLodestar Amazon All-in-One MCP server with an authorized seller account. Fee estimates come from Amazon's Product Fees API; actuals from Finance API settlement data. Live operation needs real seller credentials.
metadata:
  version: 1.0.0
  owner: TradeLodestar
---

# Profit Truth — Per-SKU True Profitability

Most sellers know their revenue. Almost none know their true per-SKU profit. This skill computes the profit waterfall and forces the decisions sellers avoid: which SKUs to keep, fix, reprice, or kill.

## The Profit Waterfall (per SKU, per period)

```
Gross revenue (orders)
− Referral fee            → estimate_fees_for_sku / estimate_fees_batch
− FBA / fulfillment fees  → estimate_fees_for_sku (FBA) or shipping costs (MFN)
− Attributed ad spend     → ads_* campaign data mapped to ASINs
− Returns cost            → return rate × (refund + return shipping + lost fee estimate)
= NET PROFIT  →  margin %  →  verdict
```

## Use When

- Seller asks about margins, profitability, "which products make money".
- Pricing decisions, SKU rationalization ("keep or kill"), ad budget justification.
- Monthly P&L review.

## Don't Use When

- No orders/finance data in the period — say so instead of inventing a P&L.
- The seller wants tax filing — this is management accounting, not a CA.

## Methodology

1. **Revenue** — orders in the period per SKU (units × sale price, net of order-level discounts/promotions where the API reports them).
2. **Marketplace fees** — `estimate_fees_for_sku` / `estimate_fees_batch` per SKU (referral + variable closing/FBA fees). Label as ESTIMATES.
3. **Fulfillment** — FBA fees from the fee estimate; for merchant-fulfilled, use the seller's per-order shipping cost (ask once in setup, reuse).
4. **Ad spend** — map campaigns to advertised ASINs; attribute spend proportionally. Where a campaign covers many ASINs and mapping is ambiguous, attribute by attributed-sales share and SAY SO.
5. **Returns cost** — return rate per SKU × average order value impact (refunded revenue + return shipping where known). Returns above category norms get flagged separately as a listing-quality signal (feeds the growth-loop).
6. **GST/tax** — apply the seller's GST rate if provided; otherwise show pre-tax profit and label it clearly. Never assume a tax rate.

**Actuals vs estimates:** fee estimates are replaced by Finance API actuals (`list_finance_transactions`, settlement data) whenever available. Monthly runs after settlement = highest accuracy. Always label each line as actual or estimate.

## Verdicts (per SKU)

- **WINNER** — healthy margin (above seller's target): protect it — keep in stock, defend Buy Box, consider scaling ads.
- **MARGINAL** — thin but positive: fix candidates — reprice, cut ad waste, reduce returns, or renegotiate cost.
- **LOSER** — negative net: kill or fix within one cycle. Options: raise price (check Buy Box impact), cut ad spend to zero, fix returns, or delist. Never let a LOSER run on autopilot.
- **UNKNOWN** — insufficient data: say what's missing, don't guess.

## Rules

- Never present an estimate as an actual. Every waterfall line is labeled.
- Never invent a cost the seller didn't provide and the API didn't return — mark it "not available" and show profit both with and without it where material.
- Never recommend killing a SKU on one bad week — use 4+ weeks of data for kill decisions; flag early, decide on evidence.
- Ad attribution ambiguity must be disclosed, not hidden in a footnote.
- This is decision support, not financial advice. Major calls (delisting a hero SKU, large repricing) need the seller's explicit approval.

## Client Notes

- **Muse (Dhanasvi):** runs monthly profit-truth as a scheduled job; the waterfall arrives as a ranked table with verdicts and proposed actions; kill/fix decisions need seller approval.
- **ChatGPT:** templates in `profit-truth/chatgpt/` — monthly deep-dive + weekly margin guard. Paste into Scheduled Tasks.

## Edge Cases

- **No ad spend on a SKU:** waterfall still works — fees + returns only.
- **New SKU, no history:** mark UNKNOWN; revisit after 4 weeks of data.
- **Bundles/variants:** analyze at the level the data supports; say which level you're reporting.
- **Multi-marketplace:** run per marketplace first, then consolidate — fee structures differ.
