---
name: competitor-radar
description: Early-warning radar for Amazon sellers — detects competitor new launches, seller-count spikes on your ASINs, and price-war formations BEFORE they hit your Buy Box and margins. Uses only authorized signals (catalog, offer counts, BSR, featured-offer snapshots). Use when the seller asks about competitors, market threats, or wants proactive defense instead of surprise.
license: Apache-2.0
compatibility: Requires the TradeLodestar Amazon All-in-One MCP server with an authorized seller account. Builds on the competitor-research skill's legal V1 signals. All signals are point-in-time — cited with as-of timestamps, never presented as trends from a single snapshot.
metadata:
  version: 1.0.0
  owner: TradeLodestar
---

# Competitor Radar — See the Threat Before It Hits

By the time a seller notices a competitor, the Buy Box is already gone. This skill watches the legal signals continuously and warns early: new launches, seller pile-ons, and price wars forming.

## Use When

- Seller asks about competitors, market threats, new entrants.
- Weekly radar sweep as a scheduled job.
- Any hero ASIN shows Buy Box or conversion wobble — check the radar before diagnosing.

## Don't Use When

- The seller wants keyword rank tracking at scale or review velocity — unavailable from authorized sources; this skill doesn't fake them (see `competitor-research` limits).

## The Watchlist

Set during setup (or first run):
- **Hero ASINs** (mine): offer-count and featured-offer watch.
- **Competitor brands/ASINs**: new-launch watch in my categories.
- **Categories**: new-entrant watch (new ASINs from unknown brands gaining BSR fast).

## The Signals (all authorized, all point-in-time)

1. **Seller-count spike** — `competitor_get_offers`: sellers on my hero ASIN jumps (e.g. 3 → 8 in a week). Pile-on = price pressure coming.
2. **Featured-offer change** — `competitor_get_featured_offer`: I lost the Buy Box, or the winner's price dropped. Diagnose immediately (price? fulfillment? metrics?).
3. **New launch detection** — catalog keyword search in my categories: new ASINs from tracked competitor brands, or unknown brands with suspiciously fast BSR climbs. Brief: price, positioning, what they're doing differently.
4. **Price-war formation** — 2+ sellers undercutting within 7 days on a hero ASIN = war forming. Alert BEFORE my margin forces me to follow them down.
5. **BSR shifts** — `competitor_get_bsr`: my rank vs tracked competitors, week over week. A competitor climbing while I stall = investigate their listing/ads.

## Response Playbook (alert fires → what we do)

- **New competitor launch:** brief the seller (who, price, positioning gap) → listing gap check (`growth-loop`) → decide: ignore, out-list, or out-serve.
- **Seller pile-on:** Buy Box defense play (`growth-loop`) — margin-aware, never a race to the bottom.
- **Price war forming:** `price-ladder` thinking in reverse — what's MY walk-away price? Set the floor in advance; the radar enforces it emotionally when the war is hot.
- **Competitor climbing in BSR:** teardown — what changed in their listing? (title, images, A+). Feed findings to the listing optimizer.

## Rules

- Alert fatigue kills radar: alert only on meaningful changes (thresholds in setup — e.g. seller count +3, price drop >5%, new tracked-brand launch). Everything else goes in the weekly digest.
- Every signal cited with as-of timestamp. One snapshot is not a trend — two consecutive sweeps make a pattern.
- Never scrape, never pool data across sellers, never redistribute. Tenant-isolated snapshots only (per `competitor-research` V1 rules).
- Radar informs; the seller decides responses. No auto-repricing wars.

## Client Notes

- **Muse (Dhanasvi):** weekly radar sweep as a scheduled job; formation alerts (price war, pile-on) fire immediately.
- **ChatGPT:** template in `competitor-radar/chatgpt/`.

## Edge Cases

- **No competitors tracked yet:** first run builds the watchlist from the category's current top sellers — labeled as initial, refined over time.
- **Private-label moat (no direct competitors):** radar watches for copycats — new ASINs with near-identical titles/images.
- **Seasonal noise:** festival periods distort everything — interpret festival-week signals against festival baselines, not normal ones.
