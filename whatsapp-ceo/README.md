# WhatsApp CEO — The Business in Your Pocket

Sellers live on WhatsApp — dashboards get opened weekly, WhatsApp hourly. WhatsApp CEO is the specification for delivering the entire automation layer (briefs, critical alerts, approvals) over WhatsApp.

> **Status: specification for Phase 2.** Routing rules, message formats, quiet hours, rate limits, and approval safety are fully defined in `skills/whatsapp-ceo/SKILL.md`. Live delivery needs the hosted scheduler + WhatsApp Business API — not built yet. This skill is the blueprint the build will follow, so nothing gets redesigned later.

## The design in brief

- **WhatsApp gets:** morning brief (one message), CRITICAL alerts only, approval requests with Approve/Reject + unique code.
- **WhatsApp never gets:** weekly reports, data dumps, or >~8 messages/day.
- **Quiet hours:** 10 PM–7 AM default; critical = money actively being lost.
- **Approval safety:** code + explicit APPROVE required; bare "ok" is not approval; high-stakes needs double confirmation; every approval logged; "stop" halts everything.

## For Muse (Dhanasvi)

Until Phase 2 ships, the main chat remains the delivery channel. This spec ensures the day-one WhatsApp build matches the behavior sellers were promised.

## Honest limits

- Nothing here sends a message today — saying otherwise would be a lie.
- Seller's WhatsApp number is PII: vault storage only.
- Approval ambiguity always resolves to NO action.
