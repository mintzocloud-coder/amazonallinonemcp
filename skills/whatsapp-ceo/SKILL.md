---
name: whatsapp-ceo
description: CEO Mode delivered over WhatsApp — the morning brief, critical alerts, and approval requests where sellers actually live. Defines message routing, quiet hours, rate limits, and safe approval flows. Use when the seller wants automation updates and approvals on WhatsApp instead of (or alongside) chat apps.
license: Apache-2.0
compatibility: SPECIFICATION ONLY — delivery requires Phase 2 hosted infrastructure (TradeLodestar scheduler + WhatsApp Business API + tenant state). This skill defines exactly what gets built: routing rules, message formats, and approval safety. Nothing here sends a WhatsApp message today.
metadata:
  version: 1.0.0
  owner: TradeLodestar
  phase: 2
---

# WhatsApp CEO — The Business in Your Pocket

Sellers live on WhatsApp. Dashboards get opened weekly; WhatsApp gets opened hourly. This skill specifies how the entire automation layer (CEO Mode + Growth Loop + Profit Truth + Festival Autopilot) reaches the seller on WhatsApp — and how approvals come back safely.

> **Status: specification.** The routing, formats, and safety rules below are the build blueprint for Phase 2 (hosted scheduler + WhatsApp Business API). No messages are sent by this skill today.

## Use When

- Seller asks for updates/approvals on WhatsApp.
- Phase 2 planning: this is the spec the build follows.

## Don't Use When

- Anyone expects live WhatsApp delivery now — state the Phase 2 dependency every time.

## Message Routing (what goes where)

**WhatsApp gets:**
- Morning Command Brief (one message, ~8 AM seller timezone): yesterday's sales, Buy Box, stock flags, top 3 actions.
- CRITICAL alerts only: Buy Box lost, stockout/<7 days cover, account health warning, margin-bleed kill-switch, negative review.
- Approval requests: listing rewrite, ad budget shift, price rung change, experiment winner adoption — each with Approve / Reject / Discuss options.

**WhatsApp NEVER gets:**
- Routine weekly reports (those stay in the main chat/email — WhatsApp is for action, not archives).
- Raw data dumps, full waterfalls, multi-page tables.
- More than ~8 messages/day outside true emergencies (rate limit — alert fatigue kills the channel).

## Quiet Hours

- Default: no non-critical messages 10 PM–7 AM seller timezone. Critical = money actively being lost (Buy Box gone, stockout on hero SKU, account health threat).
- Festival peak weeks: seller may opt into extended hours; recorded as an explicit choice.

## Approval Safety (the critical design)

Approvals move money. The flow must be unambiguous:

1. Every approval request carries: what changes, from → to, expected impact, and a unique short code (e.g. `APR-4821`).
2. Seller replies with the code + APPROVE (or taps the Approve button). A bare "ok" / "haan" / emoji is NOT approval — the bot asks for the code.
3. High-stakes actions (delisting a SKU, price changes >10%, ad budget shifts >25%) require the code + a second confirmation. No exceptions.
4. Every approval is logged: timestamp, code, exact change, before/after values. The log is the liability boundary.
5. "Stop" / "band karo" halts ALL automation immediately, including WhatsApp messages except the confirmation.

## Message Formats

- **Brief:** 6–10 lines max. Numbers first, actions last. Hindi/Hinglish or English per seller preference (captured in setup).
- **Alert:** one line: what happened + the money at stake + the proposed fix + approval code.
- **Approval:** what → to what → expected impact → reply `APPROVE <code>`.

## Phase 2 Build Checklist (from this spec)

- [ ] Hosted scheduler (job queue, tenant state, retries)
- [ ] WhatsApp Business API integration (templates approved for briefs/alerts)
- [ ] Per-seller preferences: language, quiet hours, thresholds, rate limit
- [ ] Approval state machine (pending → approved/rejected/expired; expiry = no action, never assumed approval)
- [ ] Full audit log of every message and approval
- [ ] Kill-switch honoring "stop" within one cycle

## Rules

- Never present this as working today. "WhatsApp CEO" ships with Phase 2 — the spec is ready, the infra is not.
- Approval ambiguity always resolves to NO action. A confused seller must never accidentally approve.
- The seller's WhatsApp number is PII — vault storage, never logs, never shared.
