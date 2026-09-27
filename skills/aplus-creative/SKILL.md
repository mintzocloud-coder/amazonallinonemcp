---
name: aplus-creative
description: AI-generated A+ Content and creative briefs for Amazon sellers — module plans, copy, and image briefs per SKU built from the seller's own reviews, competitor positioning gaps, and brand story. Feeds the AI Product Shoot service (image briefs → professional creatives) and the Experiment Engine (new A+ as Version B). Use when the seller wants A+ Content, better images, or brand-story upgrades.
license: Apache-2.0
compatibility: Requires the TradeLodestar Amazon All-in-One MCP server with an authorized seller account. Brand Registry required for A+ Content on Amazon. Copy and creative briefs are proposals the seller approves; publishing happens in Seller Central.
metadata:
  version: 1.0.0
  owner: TradeLodestar
---

# A+ Creative Engine — Content That Converts

A+ Content lifts conversion — but most sellers ship generic modules with stock copy. This skill builds A+ that actually sells: module plan, persuasive copy, and image briefs, all derived from what buyers already said they care about.

## Use When

- Seller wants A+ Content, better product images, or brand-story upgrades.
- `growth-loop` listing optimizer flags weak A+ as the conversion bottleneck.
- New hero SKU launch — A+ ready before the ad spend starts.

## Don't Use When

- Seller isn't Brand Registry enrolled — A+ Content requires it. Say so; offer the image-brief part anyway (better main images help regardless).

## The Method

### 1. Research (per SKU)

- **My reviews:** top objections + top praises → the A+ must answer objections and amplify praises, in buyers' own words.
- **Competitor A+:** what modules do the top-3 competitors use? Where's the positioning gap (e.g. nobody shows a comparison chart, nobody shows lifestyle scale)?
- **Brand story:** one consistent narrative across the SKU family — not a different personality per listing.

### 2. Module plan

Pick 5–7 modules max (more = nobody scrolls):
- Hero banner (brand promise, one line)
- Feature deep-dives (3–4: each answers one buyer objection with proof)
- Comparison chart (vs typical alternatives — honest, no competitor naming unless factual and allowed)
- Lifestyle/scale module (size confusion is the #1 image-driven return cause — show scale)
- Brand story closer

### 3. Copy + image briefs

- **Copy:** per module, tight and claim-safe. Every claim must be supportable by the product — no fake awards, no invented stats, no "best on Amazon".
- **Image briefs:** per module, shot-by-shot: angle, props, text overlay copy, lifestyle context. These briefs feed directly into the **AI Product Shoot service** (₹4,999/10 images) — the SaaS tells the service exactly what to create. Service ↔ SaaS loop.
- Festive variants: for `festival-autopilot` peaks, a festive overlay brief (Diwali/Christmas version of the hero banner).

### 4. Test it

- New A+ ships as **Version B in the Experiment Engine** — the highest-evidence A/B candidate there is. Measure conversion lift; keep or iterate.

## Rules

- Brand Registry required for A+ — checked first, stated if missing.
- Claims must be supportable. A+ is Amazon-reviewed; rejected modules waste weeks.
- Copy and briefs are proposals — seller approves before design/production spend.
- Never copy a competitor's A+ layout or copy verbatim — positioning gaps, not plagiarism.
- One SKU family, one brand voice.

## Client Notes

- **Muse (Dhanasvi):** per-SKU creative sprints as scheduled work; briefs arrive ready to hand to the Product Shoot service; A+ goes to the experiment engine.
- **ChatGPT:** template in `aplus-creative/chatgpt/` — per-SKU creative brief generator.

## Edge Cases

- **No reviews yet:** build from category-level buyer objections (labeled as such) + competitor gaps; rebuild after 50+ reviews.
- **Variant family:** one module plan, per-variant image swaps — don't rebuild from scratch per color/size.
- **Rejected by Amazon:** read the rejection reason, fix exactly that, resubmit — log the pattern so future briefs avoid it.
