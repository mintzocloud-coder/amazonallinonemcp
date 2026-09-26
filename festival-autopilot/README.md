# Festival Autopilot — Marketplace-Aware Peak Season

Festivals are the year's biggest sales windows — but only if the AI knows WHICH marketplace it's operating in. Festival Autopilot's first job is always marketplace detection (India ≠ US ≠ UK ≠ UAE), then it loads that region's real festival calendar, resolves exact dates for the current year, and runs a T-60 → T+7 countdown playbook.

## How it works

1. **Detect marketplace** — from the CEO Mode seller profile, API marketplace IDs, or one direct question. Multiple marketplaces = separate countdowns, never blended.
2. **Load calendar** — `festival-autopilot/festivals.yaml` (IN / US / UK / AE, extendable).
3. **Resolve dates** — fixed rules computed; movable festivals (Diwali, Eid, Ramadan, Navratri, Easter) verified at runtime via search; sale events (Prime Day, Big Billion Days, Great Indian Festival) from official announcements. Memorized dates are forbidden.
4. **Run the countdown** — T-60 stock ramp & deal deadlines → T-45 listing refresh → T-30 ad ramp & competitor watch → T-14 stock lock & ad pauses → T-7 daily pulse & kill-switch → T+7 returns watch & honest scorecard.

## Festival vs sale event

Religious/cultural festivals (Diwali, Christmas, Eid) and marketplace sale events (Prime Day, Big Billion Days, Great Indian Festival, Black Friday) are tracked separately — the sale events are often the bigger revenue spike, and their deal-submission deadlines are the most-missed item in the whole system.

## For Muse (Dhanasvi)

The skill (`skills/festival-autopilot/SKILL.md`) is the operating manual. Countdown stages fire as scheduled jobs anchored to the resolved festival date; every action arrives as a proposal for approval.

## For ChatGPT

Connect the TradeLodestar Amazon MCP server, then create a weekly Scheduled Task from `festival-autopilot/chatgpt/festival-countdown.md` — it detects the marketplace, resolves the next peak, and starts the right countdown automatically.

## Honest limits

- Movable festival dates are never trusted from memory — unresolved date = no countdown.
- New marketplaces with no history use labeled assumptions, calibrated after the first peak.
- Sale-event dates come from official announcements only.
- Post-festival scorecard is mandatory — the autopilot must learn from each peak, including misses.
