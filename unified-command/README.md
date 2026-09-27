# Unified Command — Amazon + Flipkart, One View

Two dashboards, two fee structures, zero combined truth — Unified Command fixes that for sellers on both marketplaces.

## The three jobs

1. **One P&L** — per-SKU profit waterfall per marketplace, then combined. Verdicts per channel: the SKU profitable on Amazon but bleeding on Flipkart (or reverse) becomes visible for the first time.
2. **Price Parity Guard** — same SKU, both marketplaces: gaps above threshold get flagged with margin shown on BOTH sides at the proposed price (fee structures differ — price parity ≠ margin parity).
3. **Stock Split Optimizer** — allocate replenishment by velocity share; critical alert when one marketplace stockouts while the other sits on 30+ days cover.

## For Muse (Dhanasvi)

Weekly unified review as a scheduled job; parity breaks and stockout-mismatches alert immediately. Requires both MCP servers with authorized seller accounts.

## For ChatGPT

Connect BOTH MCP servers, then create a weekly Scheduled Task from `unified-command/chatgpt/weekly-unified-command.md`.

## Honest limits

- One server unreachable = single-marketplace view, clearly labeled. Never a faked unified number.
- Cross-country (amazon.com + amazon.in) is reported separately — FX and fee regimes differ too much for one table.
- New marketplace needs 4–6 weeks of data before verdicts.
- Inventory transfers and delistings are strategic — proposed with evidence, decided by the seller.
