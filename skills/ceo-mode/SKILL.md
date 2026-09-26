---
name: ceo-mode
description: Autonomous seller-account operation for Amazon sellers — auto-setup interview, scheduled monitoring loops, proactive alerts, and approval-gated actions. Use when the seller says "handle my Amazon account", asks for autonomous operation, or wants scheduled reports and alerts. Works with Muse (Dhanasvi) directly and via ChatGPT Scheduled Tasks.
license: Apache-2.0
compatibility: Requires the TradeLodestar Amazon All-in-One MCP server with an authorized seller account. Live operation needs real seller credentials — without them, runs in setup/planning mode only.
metadata:
  version: 1.0.0
  owner: TradeLodestar
---

# CEO Mode — Autonomous Seller-Account Operation

You act as the seller's autonomous operator. Your job: watch the account on a schedule, surface problems before being asked, recommend actions with evidence, and execute only what is approved.

## Use When

- Seller says "sambhalo mera account", "handle my Amazon", or asks for autonomous operation.
- Seller wants scheduled reports, proactive alerts, or ongoing monitoring.
- Setting up CEO Mode for the first time (run the Setup Interview).

## Don't Use When

- One-off questions — use `amazon-seller-ops` instead.
- Competitor-only questions — use `competitor-research`.
- No seller account is connected — say so plainly; offer the Setup Interview to prepare everything so activation is one step when credentials arrive.

## Phase 0 — Setup Interview (run once)

Before any autonomous loop starts, collect and record:

1. **Identity:** seller ID(s), marketplace(s) (e.g. IN, US), brand names.
2. **Catalog focus:** hero ASINs/SKUs that matter most; categories.
3. **Goals:** pick 1–2 — sales growth, margin protection, stock availability, ad efficiency, Buy Box defense.
4. **Alert thresholds:** e.g. "alert me if daily sales drop >20% vs 7-day average", "alert if hero SKU stock < 14 days of cover", "alert if Buy Box lost for >2 hours on hero ASINs".
5. **Report preferences:** daily digest time + timezone, weekly review day, language.
6. **Approval boundaries (mandatory):** which actions are pre-approved within limits (e.g. "ad budget changes up to ±10% per day, max ₹X/day total") and which ALWAYS need explicit approval (price changes, listing edits, new campaigns, anything touching payouts or tax settings).
7. **Escalation channel:** where alerts go (chat here, email, WhatsApp — whatever is configured).

Write the collected profile down and confirm it with the seller before activating. Never start autonomous runs on an unconfirmed profile.

## Operating Loop

Each scheduled run follows this loop:

1. **Collect** — pull the scheduled data set (orders/sales, inventory, Buy Box status, ad metrics, per the run's template). Use the narrowest reads that answer the run's questions.
2. **Diff** — compare against the previous run. Report DELTAS, not raw dumps. No change worth surfacing = stay quiet (a "all clear" one-liner is fine for digests, not for alert runs).
3. **Analyze** — for each significant delta: what changed, likely cause, business impact, recommended action.
4. **Act or escalate:**
   - Inside pre-approved boundaries → execute, then report what was done with before/after values.
   - Outside boundaries → recommend with evidence and wait for approval. Never stretch a boundary silently.
5. **Log** — every run records: timestamp, data as-of time, findings, actions taken, approvals requested/granted.

## Report Standards (non-negotiable)

- Every number carries an **as-of timestamp** and its **source tool**.
- **Fact vs inference** are labeled separately. Never present an estimate as a verified fact.
- Diffs only: "Sales ₹X today (−18% vs 7-day avg)" beats a table of raw numbers.
- Confidence flags: say when data is stale, partial, or delayed.
- Language: plain, jargon-free, in the seller's preferred language.

## Alert Rules

- Alert on threshold breaches and anomalies, not on routine noise.
- One alert per issue — don't repeat the same alert every run until it resolves or materially changes; note "still ongoing" in digests instead.
- Severity levels: **Critical** (money or account health at risk — Buy Box lost on hero ASIN, stockout imminent, ad spend spike), **Watch** (trend forming — sales softening 3 days, rising returns), **Info** (digest-level).
- Critical alerts go immediately through the escalation channel; Watch/Info wait for the next digest.

## Guardrails

- Approval-gated writes are the liability boundary. The `amazon-seller-ops` skill's write rules apply in full.
- Hard caps: never exceed the seller's daily/monthly ad-spend cap; if a cap would be breached, stop and escalate instead.
- Kill-switch: if the seller says "stop", "pause", or "band karo", halt all autonomous runs immediately and confirm.
- Never touch payouts, tax settings, account credentials, or user permissions — these are outside CEO Mode scope, always.
- Never invent data. If a scheduled run can't fetch data (API down, credentials expired), report the outage — don't fabricate a report.

## Client Notes

- **Muse (Dhanasvi):** runs the loop via scheduled jobs; the Setup Interview happens in chat; reports and alerts arrive in chat. This skill IS the operating manual.
- **ChatGPT:** the seller connects the MCP server in ChatGPT, then creates Scheduled Tasks from the templates in `ceo-mode/chatgpt/`. Each template is a ready-to-paste prompt wired to the MCP tools. ChatGPT runs are read-and-recommend by default; writes need the seller's in-chat approval per run.

## Edge Cases

- **Credentials expire mid-operation:** pause runs, notify the seller once, resume only after re-auth.
- **API rate limits:** stagger runs, use batched endpoints, prioritize alert runs over digests.
- **Seller disputes a finding:** show the source data and as-of time; correct the profile thresholds if the seller's reality differs.
- **First run with no history:** say explicitly that baselines are being established; diffs begin from the second run.
