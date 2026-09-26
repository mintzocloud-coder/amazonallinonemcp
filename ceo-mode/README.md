# CEO Mode — Autonomous Seller-Account Operation

CEO Mode turns the TradeLodestar Amazon MCP server from a toolset into an autonomous operator: scheduled monitoring, proactive alerts, and approval-gated actions — for the AI clients sellers already use.

## How it works

```
Seller connects MCP ──▶ CEO Mode Setup Interview ──▶ Scheduled runs ──▶ Alerts / Digests / Proposals
     (one time)              (goals, thresholds,          (daily / 4-hourly / weekly)
                              approval boundaries)
```

1. **Connect** the MCP server in the AI client (Muse or ChatGPT) with the seller's authorized Amazon credentials.
2. **Setup Interview** — the `ceo-mode` skill (`skills/ceo-mode/SKILL.md`) interviews the seller once: seller IDs, marketplaces, hero SKUs, goals, alert thresholds, report preferences, and — mandatory — approval boundaries (what the AI may do alone vs what always needs a yes).
3. **Scheduled runs** take over: digests, watchdogs, and reviews run on their own; the seller only sees deltas, breaches, and proposals.

## For Muse (Dhanasvi)

The `ceo-mode` skill is the operating manual. Scheduled runs execute as Muse scheduled jobs; setup happens in chat; reports and alerts arrive in chat. Read-and-recommend by default; writes only inside the seller's confirmed approval boundaries.

## For ChatGPT

1. Connect the TradeLodestar Amazon MCP server in ChatGPT (Settings → Apps/Connectors).
2. Create Scheduled Tasks from the ready-to-paste templates in `ceo-mode/chatgpt/`:
   - `daily-ops-digest.md` — daily, morning: sales vs avg, inventory cover, Buy Box, ad spend vs budget.
   - `inventory-buybox-alerts.md` — every 4–6 hours in selling hours: silent unless a threshold breaches.
   - `weekly-ad-review.md` — weekly: campaign deltas, waste flags, budget-shift proposals.
3. Run the Setup Interview first (paste: "Run the CEO Mode setup interview from the ceo-mode skill"), so thresholds and approval boundaries exist before the first scheduled run.

## Prerequisites (honest)

- A **real authorized seller account** must be connected. With mocked/dummy credentials, CEO Mode runs in planning mode only — it will say so instead of fabricating activity.
- Amazon SP-API / Ads API access requires the seller's OAuth authorization (and Amazon's app approval for a public app — in progress, not granted yet).
- ChatGPT Scheduled Tasks needs a Plus/Pro/Business/Edu plan.
- Approval-gated writes are the liability boundary: the AI proposes, the seller approves, the log records before/after. "Stop"/"pause"/"band karo" halts everything immediately.

## What's next (Phase 2+)

Hosted TradeLodestar scheduler (multi-client, event-driven triggers via SP-API notifications, token vault, unified audit trail), Flipkart CEO Mode templates, and pre-approved guardrail envelopes with anomaly kill-switches.
