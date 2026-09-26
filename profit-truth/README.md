# Profit Truth — Per-SKU True Profitability

Revenue is vanity. Profit is sanity. Profit Truth computes the per-SKU profit waterfall so sellers finally see which products make money and which silently lose it.

## The waterfall

```
Gross revenue (orders)
− Referral fee              → estimate_fees_for_sku / estimate_fees_batch
− FBA / fulfillment fees    → fee estimates (FBA) or seller's shipping cost (MFN)
− Attributed ad spend       → ads_* campaigns mapped to ASINs
− Returns cost              → return rate × (refund + return shipping)
= NET PROFIT → margin % → verdict
```

## Verdicts

- **WINNER** — above target margin: protect, keep in stock, defend Buy Box, scale ads.
- **MARGINAL** — thin but positive: one fix away (reprice, cut waste, reduce returns).
- **LOSER** — negative net: fix within one cycle or kill. Never on autopilot.
- **UNKNOWN** — insufficient data: stated, not guessed.

## For Muse (Dhanasvi)

The skill (`skills/profit-truth/SKILL.md`) is the operating manual. Monthly profit-truth runs as a scheduled job; the ranked waterfall with verdicts and proposed actions arrives for seller approval. Kill/fix decisions always need explicit approval.

## For ChatGPT

Connect the TradeLodestar Amazon MCP server, then create Scheduled Tasks from `profit-truth/chatgpt/`:

- `monthly-profit-truth.md` — monthly (3rd, after settlement): full per-SKU waterfall, ranked verdicts, fix-or-kill proposals, top money-losers in ₹/$.
- `weekly-margin-guard.md` — weekly (Friday): silent unless a hero SKU bleeds margin.

Prerequisites: CEO Mode setup (hero SKUs, target margin, ad-spend cap) makes both templates sharper, but they run standalone.

## Honest limits

- Fee estimates are estimates until Finance API settlement actuals arrive — every line is labeled actual vs estimate.
- Ad attribution is approximate where campaigns span many ASINs — disclosed, not hidden.
- Never invent a cost; never assume a GST rate; no kill decisions on <4 weeks of data.
- Management accounting for decisions — not a CA, not tax filing.
