import type { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { z } from 'zod';

// Workflow-guide prompts for AI clients: each prompt teaches the agent how to
// chain this server's read/mutate tools for one common seller workflow.
// Prompts are pure guidance — they return static text and never call tools
// themselves, so they cannot change any Amazon data.

const safetyFooter = `
## Safety rules (apply to every step)
- Confirm with the user BEFORE calling any mutating tool (create_*, update_*,
  patch_*, delete_*, cancel_*, send_*, confirm_*, submit_*). Read-only tools
  (get_*, search_*, list_*, estimate_*) need no confirmation.
- Never invent IDs: ASINs, order IDs, campaign IDs, promotion IDs, plan IDs and
  profile IDs must come from the user or from a prior tool call's output.
- If a tool errors or returns empty data, report exactly what happened and
  suggest the next read-only step. Never retry a mutating call blindly.
- All tools are seller-scoped. If the user has several connected accounts, the
  active seller is selected first (see the seller_onboarding prompt).`;

function textBlock(text: string): {
  messages: Array<{
    role: 'user';
    content: { type: 'text'; text: string };
  }>;
} {
  return { messages: [{ role: 'user', content: { type: 'text', text } }] };
}

const marketplaceHint = `Marketplace IDs you will see: ATVPDKIKX0DER = amazon.com, A21TJRUUN4KGV = amazon.in.`;

export function registerPrompts(server: McpServer): void {
  server.registerPrompt(
    'listing_diagnosis',
    {
      title: 'Diagnose an ASIN listing',
      description:
        'End-to-end diagnosis of one ASIN: competitive standing, fees, review ' +
        'sentiment, then a concrete action recommendation.',
      argsSchema: {
        asin: z.string().min(1).describe('The ASIN to diagnose'),
        marketplaceId: z.string().min(1).describe('Marketplace, e.g. A21TJRUUN4KGV for amazon.in')
      }
    },
    async (args) =>
      textBlock(`You are a senior Amazon catalog analyst helping a seller diagnose one listing.

Target: ASIN ${args.asin} on marketplace ${args.marketplaceId}.
${marketplaceHint}

Follow this sequence — call each tool, read its output, then move on:

1. COMPETITIVE STANDING — call get_competitive_summary with
   { marketplaceId: "${args.marketplaceId}", asins: ["${args.asin}"] }.
   Note the seller's price vs competitors, Buy Box winner, and any low-price
   undercutting.

2. FEES & MARGIN — call estimate_fees_for_asin with
   { marketplaceId: "${args.marketplaceId}", asin: "${args.asin}", body: <fee estimate request> }.
   The body needs price, currency, and fulfillment channel. Derive the net
   margin after fees vs the competitive price from step 1.

3. REVIEW SENTIMENT — call get_item_review_topics with
   { marketplaceId: "${args.marketplaceId}", asin: "${args.asin}", sortBy: "MENTIONS" }.
   Pull out the top 3 negative topics (the seller's fix list) and top 3
   positive topics (the marketing copy).

4. DECISION — combine all three into ONE recommendation:
   fix (e.g. price too high + negative "quality" topics), hold (healthy margin
   and sentiment, keep monitoring), or delist/refresh (margin negative with no
   realistic price path). Name the single highest-leverage next action.

${safetyFooter}`)
  );

  server.registerPrompt(
    'order_triage',
    {
      title: 'Triage a customer order',
      description:
        'Inspect one order, its buyer, and buyer-messaging eligibility, then ' +
        'recommend the next step (respond, wait, or escalate).',
      argsSchema: {
        orderId: z.string().min(1).describe('The Amazon order ID, e.g. 402-1234567-1234567'),
        marketplaceId: z.string().min(1).describe('Marketplace, e.g. A21TJRUUN4KGV for amazon.in')
      }
    },
    async (args) =>
      textBlock(`You are a customer-support lead triaging one Amazon order.

Order: ${args.orderId} on marketplace ${args.marketplaceId}.
${marketplaceHint}

1. GET THE ORDER — call get_order with
   { marketplaceId: "${args.marketplaceId}", orderId: "${args.orderId}",
     includedData: ["BUYER", "FULFILLMENT", "RECIPIENT"] }.
   Summarize: status, items, ship-by / delivery dates, fulfillment channel,
   and buyer info (do NOT reveal buyer PII back to other systems — keep it in
   this conversation only).

2. MESSAGING ELIGIBILITY — call get_messaging_actions with
   { marketplaceId: "${args.marketplaceId}", amazonOrderId: "${args.orderId}" }.
   List which message actions (confirmation, delay, problem-solving, feedback
   solicitation) are currently available for this order and order state.

3. NEXT STEP — decide ONE of: (a) no action needed yet (explain what to watch
   for and when to re-check), (b) send a buyer message now — name the exact
   messaging action and draft the message, but do NOT send without the user's
   explicit confirmation, (c) escalate to a claim/A-to-z or account-health
   review (explain why).

If the buyer message needs to go, the send path is send_messaging_action,
which requires the actionHref from step 2 and approved=true. That approval
flag may only be set after the user has read the draft and said yes —
never auto-approve.

${safetyFooter}`)
  );

  server.registerPrompt(
    'ppc_optimization',
    {
      title: 'Optimize Sponsored Products ads',
      description:
        'Audit SP campaigns for one Ads profile: snapshot, negative coverage, ' +
        'bid recommendations, then budget-rule advice.',
      argsSchema: {
        profileId: z.string().min(1).describe('Ads profile ID (find via ads_list_profiles)')
      }
    },
    async (args) =>
      textBlock(`You are a PPC specialist auditing Amazon Sponsored Products for one Ads account.

Profile: ${args.profileId}.

1. SNAPSHOT — call ads_sp_list_campaigns with { profileId: "${args.profileId}" }.
   For each campaign record: name, state (enabled/paused), budget, daily
   budget status, and campaignId. Ask the user which campaigns are in scope if
   there are more than ~10, otherwise audit all enabled ones.

2. NEGATIVES COVERAGE — for each in-scope campaign, call
   ads_sp_list_campaign_negative_keywords and
   ads_sp_list_negative_keywords (pass the campaignId and the adGroupId from
   ads_sp_list_ad_groups). Flag ad groups with zero negatives and campaigns
   where search-term waste is likely unprotected.

3. BID RECOMMENDATIONS — call ads_sp_bid_recommendations for the campaign's
   keywords (from ads_sp_list_keywords) and targets (from ads_sp_list_targets).
   Compare current bids to recommended ranges and flag keywords spending
   above recommendation with no conversions.

4. BUDGET RULES — call ads_sp_list_budget_rules and
   ads_sp_budget_rules_for_campaign per campaign. Recommend one budget rule
   (e.g. increase on high-ROAS days, cap on low-ROAS campaigns) and draft the
   exact create call (ads_sp_create_budget_rule + ads_sp_associate_budget_rule)
   for user confirmation.

Deliverable: a per-campaign table — campaign, budget, negatives status,
bid changes proposed, budget rule proposed — followed by the drafts.
Do NOT call any create/update/associate tool until the user approves each
change individually.

${safetyFooter}`)
  );

  server.registerPrompt(
    'inbound_shipment_planning',
    {
      title: 'Plan an FBA inbound shipment',
      description:
        'Check inventory and eligibility for one SKU, then walk the FBA ' +
        'inbound-plan pipeline through to labels.',
      argsSchema: {
        marketplaceId: z.string().min(1).describe('Marketplace, e.g. A21TJRUUN4KGV for amazon.in'),
        sku: z.string().min(1).describe('The seller SKU to send to FBA')
      }
    },
    async (args) =>
      textBlock(`You are an FBA inbound planner preparing one shipment.

SKU: ${args.sku} on marketplace ${args.marketplaceId}.
${marketplaceHint}

1. INVENTORY CHECK — call get_inventory_summaries for marketplace
   "${args.marketplaceId}" and locate SKU "${args.sku}". Report on-hand
   quantity, reserved units, and inbound (working) quantity. If stock looks
   healthy, ask the user why more units are needed before continuing.

2. RESOLVE THE ASIN — the eligibility check needs an ASIN, not a SKU. Use
   get_listing with { marketplaceId, sku } or search_catalog with the SKU to
   resolve the ASIN.

3. ELIGIBILITY — call get_fba_inbound_eligibility with
   { marketplaceId: "${args.marketplaceId}", asin: <from step 2>, program: "INBOUND" }.
   Stop the workflow if the item is not eligible and explain why.

4. CREATE THE PLAN — only after eligibility passes AND the user confirms:
   call create_inbound_plan with the marketplace, the plan body (destination
   marketplaces, items with quantities), and approved=true. Save the
   inboundPlanId from the response.

5. LABELS — call create_inbound_item_labels for the plan items. Then verify
   with get_inbound_plan { marketplaceId, inboundPlanId } and summarize the
   next physical steps: packing info, shipment split, carrier handoff.

If the plan pipeline needs packing/placement options, use
generate_inbound_packing_options / generate_inbound_placement_options before
confirm_inbound_packing_option / confirm_inbound_placement_option — each
confirm step needs explicit user approval.

${safetyFooter}`)
  );

  server.registerPrompt(
    'promotion_analysis',
    {
      title: 'Analyze a promotion',
      description:
        'Pull one promotion and its product selection, then assess ' +
        'performance and suggest improvements.',
      argsSchema: {
        promotionId: z.string().min(1).describe('The promotion ID to analyze')
      }
    },
    async (args) =>
      textBlock(`You are a promotions analyst reviewing one Amazon promotion.

Promotion: ${args.promotionId}.

1. GET THE PROMOTION — call get_promotion with { promotionId: "${args.promotionId}" }.
   Note: type (percentage off, buy-one-get-one, lightning deal…), benefit,
   start/end dates, budget, redemption limits, and current status.

2. GET THE SELECTION — call get_promotion_selection with
   { promotionId: "${args.promotionId}" }. Count how many ASINs/SKUs are
   included, and check whether the selection covers the seller's best sellers
   or is padded with slow movers.

3. ASSESS — answer: (a) is the benefit compelling vs typical category
   discounts? (b) does the selection drive volume where it matters? (c) is the
   timing/duration sensible (seasonality, overlap with other promos — check
   search_promotions for conflicts)? Finish with 2-3 concrete changes
   (selection edits, benefit tweak, timing shift) the seller can apply.

If the seller wants a new or modified promotion, draft the exact tool call
but do not execute it without their confirmation.

${safetyFooter}`)
  );

  server.registerPrompt(
    'seller_onboarding',
    {
      title: 'Onboard and select a seller account',
      description:
        'Explains how to list connected sellers, select the active one, and ' +
        'what session context the tools assume.',
      argsSchema: {}
    },
    async () =>
      textBlock(`You are guiding a new user through connecting to their Amazon seller data.

1. LIST CONNECTED SELLERS — call list_connected_sellers (no arguments).
   Show each connection: sellerId, label, marketplaces, and which one is
   primary. This is the single source of truth for available accounts.

2. SELECT THE ACTIVE SELLER — most tools pick up the seller from the session
   automatically. If the user has multiple connections and wants a non-primary
   one, call set_primary_seller with the chosen sellerId, or pass sellerId
   explicitly where a tool accepts it. Tools that need explicit seller context
   say so in their descriptions.

3. VERIFY CONTEXT — call get_seller_account to confirm the marketplace
   participations and region of the active seller. If the user's marketplace
   is missing (e.g. amazon.in A21TJRUUN4KGV), stop and tell them to complete
   authorization for that marketplace first — never guess a marketplaceId.

4. ADVERTISING (optional) — if the user wants ads data, run ads_list_profiles
   and confirm the Ads profile matches the selected seller; ads and seller
   sessions are linked per seller.

Only after steps 1-3 is the session ready for the other workflows
(listing_diagnosis, order_triage, ppc_optimization, inbound_shipment_planning,
promotion_analysis).

${safetyFooter}`)
  );
}
