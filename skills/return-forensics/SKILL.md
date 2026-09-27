---
name: return-forensics
description: Return root-cause analysis for Amazon sellers — clusters return reasons per SKU, maps each cluster to the fix (listing rewrite, size chart, image correction, or supplier flag), drafts the fixes, and feeds them into the listing optimizer / experiment engine. Closes the loop: returns → diagnosis → fix → verified reduction. Use when return rates spike, a SKU has chronic returns, or margins are eaten by refunds.
license: Apache-2.0
compatibility: Requires the TradeLodestar Amazon All-in-One MCP server with an authorized seller account. Return reason data comes from authorized reports/APIs; fix drafts are proposals the seller approves. Live operation needs real seller credentials.
metadata:
  version: 1.0.0
  owner: TradeLodestar
---

# Return Forensics — Turn Returns Into Listing Fixes

Every return is a customer telling you exactly what's wrong with your listing — or your product. This skill interrogates return reasons, finds the pattern, prescribes the fix, and verifies it worked.

## Use When

- Return rate spikes on any SKU; chronic high returns on a hero SKU.
- `profit-truth` shows returns eating margin.
- Post-festival returns wave (see `festival-autopilot` T+7).

## Don't Use When

- Return data is unavailable for the period — say so; don't profile from anecdotes.
- The issue is clearly logistics damage on a few orders — that's an incident, not a pattern.

## The Method

### 1. Cluster the reasons (per SKU, 30-day window)

Map raw return reasons into fix-categories:
- **Size/fit** ("too small", "too large") → listing fix: size chart, measurements in bullets + images.
- **Not as described** ("different from image", "color mismatch") → listing fix: image accuracy, color naming, honest bullets.
- **Quality/defect** ("broken", "stopped working") → NOT a listing fix: supplier/quality flag. Copywriting can't fix a bad product — say so.
- **Wrong item / late** → operations fix: fulfillment/packaging check.
- **Changed mind / found cheaper** → pricing/perception: check competitive price band, strengthen value bullets.

### 2. Threshold and verdict

- Compare each SKU's return rate vs its category norm (state the norm source or label it estimated).
- Above norm + clear cluster = **diagnosed**: the fix is prescribed.
- Above norm + no clear cluster = **investigate**: read actual review texts for the language customers use (their words become the fix's words).
- Below norm = healthy; don't optimize what's fine.

### 3. Draft the fix

- Listing fixes → concrete drafts: old bullet → new bullet, size-chart table content, image correction brief ("show the product next to a ruler / on a model with height labeled").
- Each draft feeds `growth-loop`: listing optimizer (direct rewrite) or experiment engine (as Version B candidate — the highest-evidence hypotheses).
- Supplier/ops flags → a crisp issue brief for the seller's team, not a listing draft.

### 4. Verify (4 weeks later)

- Did the return rate for that cluster drop? Report: before → after.
- If yes: bank the learning, roll out to sibling SKUs with the same pattern.
- If no: the diagnosis was wrong — say so, re-cluster. Never declare victory on hope.

## Rules

- Never blame the customer in any draft or report. The listing's job is to set correct expectations.
- Quality defects go to the supplier, not the copywriter. Listing fixes for product defects are dishonest and the returns will continue.
- "Changed mind" clusters: fix with value communication, never with fake urgency or misleading claims.
- Every fix is a proposal; the seller approves. Verification is mandatory — undiagnosed loops are worse than no loop.

## Client Notes

- **Muse (Dhanasvi):** monthly forensics run as a scheduled job; spike alerts fire immediately; fix drafts arrive for approval; 4-week verification reported.
- **ChatGPT:** template in `return-forensics/chatgpt/`.

## Edge Cases

- **New SKU, few returns:** no pattern yet — set a watch threshold, don't force a diagnosis.
- **Seasonal return waves:** compare vs the same period last year, not vs last month.
- **High-value SKUs:** even a small return-rate improvement is big money — prioritize by (return rate × price), not rate alone.
