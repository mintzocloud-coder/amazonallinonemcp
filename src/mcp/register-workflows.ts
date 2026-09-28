import type { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { z } from 'zod';
import type { AmazonRuntime } from '../runtime.js';
import { adsRuntimeForCurrentSession } from '../ads/runtime.js';
import { guardToolHandler } from './result.js';

// Composite workflow tools: each makes one server-side fan-out across existing
// domain methods so an AI client gets a full answer in a single tool call.
// Every section is independently fault-tolerant: a failed section produces an
// error note instead of failing the whole call.

type Section<T = unknown> = {
  ok: boolean;
  data?: T;
  error?: string;
  note?: string;
};

async function section<T>(fn: () => Promise<T>): Promise<Section<T>> {
  try {
    return { ok: true, data: await fn() };
  } catch (error) {
    return {
      ok: false,
      error: error instanceof Error ? error.message : String(error)
    };
  }
}

const CURRENCY_BY_MARKETPLACE: Record<string, string> = {
  ATVPDKIKX0DER: 'USD',
  A2EUQ1WTGCTBG2: 'CAD',
  A1AM78C64UM0Y8: 'MXN',
  A21TJRUUN4KGV: 'INR',
  A1PA6795UKMFR9: 'EUR',
  A1805IZSGTT6HS: 'EUR',
  A13V1IB3VIYZZH: 'EUR',
  AMEN7PMS3EDWL: 'EUR',
  A1RKKUPIHCS9HS: 'EUR',
  A17E79C6D8T8CF: 'EUR',
  A2NODRKZP88ZB9: 'SEK',
  A2Q3Y263D00KWC: 'BRL',
  A1F83G8C2ARO7P: 'GBP',
  A21TJRUUN4KGV2: 'INR',
  A1VC38T7YXB528: 'JPY',
  AAWXQ4J4TGE4U: 'SGD',
  A39IBJ37TRP1C6: 'AUD',
  A2VIGQ35RCS4UG: 'AED',
  A33AVAJ2PDY3EV: 'TRY'
};

// Best-effort price extraction from a competitive-summary batch response:
// walks the payload for the first money-like value under a price-ish key.
function extractOfferPrice(value: unknown):
  | { amount: number; currencyCode?: string }
  | undefined {
  let found:
    | { amount: number; currencyCode?: string }
    | undefined;
  const walk = (node: unknown, key: string): void => {
    if (found || node === null || typeof node !== 'object') return;
    if (Array.isArray(node)) {
      for (const item of node) walk(item, key);
      return;
    }
    const record = node as Record<string, unknown>;
    if (
      typeof record.amount === 'number' &&
      /price/i.test(key) &&
      !/reference/i.test(key)
    ) {
      found = {
        amount: record.amount,
        currencyCode:
          typeof record.currencyCode === 'string'
            ? record.currencyCode
            : undefined
      };
      return;
    }
    for (const [childKey, child] of Object.entries(record))
      walk(child, childKey);
  };
  walk(value, '');
  return found;
}

// Pull an array out of a wrapped API response, trying common envelope keys.
function pickList(value: unknown, keys: string[]): unknown[] {
  if (Array.isArray(value)) return value;
  if (value && typeof value === 'object') {
    const record = value as Record<string, unknown>;
    for (const key of keys)
      if (Array.isArray(record[key])) return record[key] as unknown[];
    for (const envelope of ['payload', 'data', 'result']) {
      const nested = record[envelope];
      if (nested && typeof nested === 'object') {
        const nestedRecord = nested as Record<string, unknown>;
        for (const key of keys)
          if (Array.isArray(nestedRecord[key]))
            return nestedRecord[key] as unknown[];
      }
    }
    for (const child of Object.values(record))
      if (Array.isArray(child)) return child as unknown[];
  }
  return [];
}

function summarizeItems(
  items: unknown[],
  keys: string[],
  limit: number
): unknown[] {
  return items.slice(0, limit).map(item => {
    if (item === null || typeof item !== 'object') return item;
    const record = item as Record<string, unknown>;
    const summary: Record<string, unknown> = {};
    for (const key of keys)
      if (key in record) summary[key] = record[key];
    return Object.keys(summary).length > 0 ? summary : record;
  });
}

function countByState(items: unknown[]): Record<string, number> {
  const counts: Record<string, number> = {};
  for (const item of items) {
    const state =
      item !== null &&
      typeof item === 'object' &&
      typeof (item as Record<string, unknown>).state === 'string'
        ? ((item as Record<string, unknown>).state as string)
        : 'UNKNOWN';
    counts[state] = (counts[state] ?? 0) + 1;
  }
  return counts;
}

const CAMPAIGN_KEYS = ['campaigns', 'sponsoredProductsCampaigns'];
const NEGATIVE_KEYWORD_KEYS = ['negativeKeywords', 'keywords'];
const NEGATIVE_TARGET_KEYS = [
  'negativeTargetingClauses',
  'negativeTargets',
  'targets'
];
const BUDGET_RULE_KEYS = ['budgetRules', 'rules'];
const PLAN_KEYS = ['inboundPlans', 'plans'];
const SHIPMENT_KEYS = ['shipments', 'inboundShipments'];

function planIdOf(plan: unknown): string | undefined {
  if (plan === null || typeof plan !== 'object') return undefined;
  const record = plan as Record<string, unknown>;
  for (const key of ['inboundPlanId', 'planId', 'id']) {
    const value = record[key];
    if (typeof value === 'string' && value.length > 0) return value;
    if (typeof value === 'number') return String(value);
  }
  return undefined;
}

// Find selection entries ({selectionId, revisionId}) in a getPromotion payload.
function findSelections(value: unknown): Array<{
  selectionId: string;
  revisionId: number;
}> {
  const out: Array<{ selectionId: string; revisionId: number }> = [];
  const walk = (node: unknown): void => {
    if (node === null || typeof node !== 'object') return;
    if (Array.isArray(node)) {
      node.forEach(walk);
      return;
    }
    const record = node as Record<string, unknown>;
    if (
      typeof record.selectionId === 'string' &&
      typeof record.revisionId === 'number'
    ) {
      out.push({
        selectionId: record.selectionId,
        revisionId: record.revisionId
      });
    }
    for (const child of Object.values(record)) walk(child);
  };
  walk(value);
  return out;
}

// Extract allowed buyer-message action names from a messaging actions response.
function extractMessageActions(value: unknown): Array<{
  actionName: string;
  href: string;
}> {
  const found = new Map<string, string>();
  const walk = (node: unknown): void => {
    if (node === null || typeof node !== 'object') return;
    if (Array.isArray(node)) {
      node.forEach(walk);
      return;
    }
    const record = node as Record<string, unknown>;
    for (const [key, child] of Object.entries(record)) {
      if (
        typeof child === 'string' &&
        /href$/i.test(key)
      ) {
        const match = child.match(/\/messages\/([A-Za-z0-9]+)/);
        if (match) found.set(match[1], child);
      }
      walk(child);
    }
  };
  walk(value);
  return [...found.entries()].map(([actionName, href]) => ({
    actionName,
    href
  }));
}

const LIST_LIMIT = 20;

export function registerWorkflowTools(
  server: McpServer,
  runtime: () => AmazonRuntime
): void {
  server.registerTool(
    'diagnose_listing',
    {
      description:
        "Health check for one ASIN: competitive pricing, fee estimate, review topics/trends, and 30-day sales in one call. Use when assessing a listing; use the single-purpose get_* tools for deeper drill-downs. Requires marketplaceId (e.g. ATVPDKIKX0DER for amazon.com), asin, optional sku. Read-only.",
      inputSchema: z.object({
        marketplaceId: z.string().min(1),
        asin: z.string().min(1),
        sku: z.string().min(1).optional()
      }),
      annotations: { readOnlyHint: true, idempotentHint: true, openWorldHint: true, title: 'Diagnose listing' }
    },
    input => guardToolHandler(async () => {
      const rt = runtime();
      const [pricing, reviewTopics, reviewTrends, salesMetrics] =
        await Promise.all([
          section(() =>
            rt.pricing.competitiveSummary(input.marketplaceId, [input.asin])
          ),
          section(() =>
            rt.customerFeedback.itemTopics(input.marketplaceId, input.asin)
          ),
          section(() =>
            rt.customerFeedback.itemTrends(input.marketplaceId, input.asin)
          ),
          section(() => {
            const end = new Date();
            const start = new Date(end.getTime() - 30 * 24 * 60 * 60 * 1000);
            return rt.sales.getOrderMetrics(input.marketplaceId, {
              start: start.toISOString(),
              end: end.toISOString(),
              granularity: 'Day',
              asin: input.asin,
              sku: input.sku
            });
          })
        ]);

      // Fees estimate is derived from the competitive summary's offer price,
      // so it runs after pricing instead of in the parallel fan-out.
      let feesEstimate: Section = { ok: false, note: 'not attempted' };
      if (pricing.ok && pricing.data !== undefined) {
        const price = extractOfferPrice(pricing.data);
        if (price) {
          feesEstimate = await section(() =>
            rt.fees.forAsin(input.marketplaceId, input.asin, {
              FeesEstimateRequest: {
                MarketplaceId: input.marketplaceId,
                Identifier: input.sku ?? input.asin,
                PriceToEstimateFees: {
                  ListingPrice: {
                    CurrencyCode:
                      price.currencyCode ??
                      CURRENCY_BY_MARKETPLACE[input.marketplaceId] ??
                      'USD',
                    Amount: price.amount
                  }
                }
              }
            })
          );
          if (feesEstimate.ok) {
            feesEstimate = {
              ...feesEstimate,
              note: `Estimated at the competitive-summary offer price of ${price.amount}${
                price.currencyCode ? ` ${price.currencyCode}` : ''
              }.`
            };
          }
        } else {
          feesEstimate = {
            ok: false,
            note: 'Fees estimate skipped: no offer price found in the competitive summary response.'
          };
        }
      } else {
        feesEstimate = {
          ok: false,
          note: 'Fees estimate skipped: competitive pricing section failed.',
          error: pricing.error
        };
      }

      return {
        input,
        competitivePricing: pricing,
        feesEstimate,
        reviewTopics,
        reviewTrends,
        salesMetrics
      };
    })
  );

  server.registerTool(
    'triage_order',
    {
      description:
        "Triage one order: details with buyer and fulfillment info plus which buyer messages Amazon allows. Use when deciding how to contact a buyer about an order; use get_order for order data alone and get_messaging_actions for messages alone. Requires marketplaceId (e.g. ATVPDKIKX0DER for amazon.com) and orderId. Read-only.",
      inputSchema: z.object({
        marketplaceId: z.string().min(1),
        orderId: z.string().min(1)
      }),
      annotations: { readOnlyHint: true, idempotentHint: true, openWorldHint: true, title: 'Triage order' }
    },
    input => guardToolHandler(async () => {
      const rt = runtime();
      const [order, messaging] = await Promise.all([
        section(() =>
          rt.orders.get(input.marketplaceId, input.orderId, [
            'BUYER',
            'FULFILLMENT',
            'PAYMENT'
          ])
        ),
        section(() =>
          rt.messaging.getActionsForOrder(
            input.marketplaceId,
            input.orderId
          )
        )
      ]);

      const allowedActions =
        messaging.ok && messaging.data !== undefined
          ? extractMessageActions(messaging.data)
          : [];

      return {
        input,
        order,
        messagingEligibility: {
          ...messaging,
          allowedActions,
          note:
            allowedActions.length > 0
              ? 'Message types Amazon currently allows for this order.'
              : 'No allowed message types found in the messaging actions response.'
        }
      };
    })
  );

  server.registerTool(
    'advertising_health_snapshot',
    {
      description:
        "Profile-level ads health: SP campaign counts by state, negative keyword/target counts, and budget rules, all capped summaries. Use for a quick account pulse; use ads_sp_list_campaigns, ads_sp_list_negative_keywords, and ads_sp_list_budget_rules for full detail. Requires profileId. Read-only.",
      inputSchema: z.object({ profileId: z.string().min(1) }),
      annotations: { readOnlyHint: true, idempotentHint: true, openWorldHint: true, title: 'Advertising health snapshot' }
    },
    input => guardToolHandler(async () => {
      const ads = adsRuntimeForCurrentSession();
      const [campaigns, negativeKeywords, negativeTargets, budgetRules] =
        await Promise.all([
          section(() =>
            ads.sponsoredProducts.listCampaigns(input.profileId, {
              maxResults: LIST_LIMIT
            })
          ),
          section(() => ads.spNegatives.listNegativeKeywords(input.profileId)),
          section(() => ads.spNegatives.listNegativeTargets(input.profileId)),
          section(() => ads.spBudgetRules.listBudgetRules(input.profileId))
        ]);

      const campaignList =
        campaigns.ok && campaigns.data !== undefined
          ? pickList(campaigns.data, CAMPAIGN_KEYS)
          : [];
      const keywordList =
        negativeKeywords.ok && negativeKeywords.data !== undefined
          ? pickList(negativeKeywords.data, NEGATIVE_KEYWORD_KEYS)
          : [];
      const targetList =
        negativeTargets.ok && negativeTargets.data !== undefined
          ? pickList(negativeTargets.data, NEGATIVE_TARGET_KEYS)
          : [];
      const ruleList =
        budgetRules.ok && budgetRules.data !== undefined
          ? pickList(budgetRules.data, BUDGET_RULE_KEYS)
          : [];

      return {
        input,
        campaigns: {
          ...campaigns,
          counts: {
            total: campaignList.length,
            byState: countByState(campaignList)
          },
          sample: summarizeItems(
            campaignList,
            ['campaignId', 'name', 'state', 'budget', 'budgetAmount', 'startDate', 'endDate'],
            LIST_LIMIT
          )
        },
        negativeKeywords: {
          ...negativeKeywords,
          counts: { total: keywordList.length },
          sample: summarizeItems(
            keywordList,
            ['keywordId', 'keywordText', 'matchType', 'state', 'campaignId', 'adGroupId'],
            LIST_LIMIT
          )
        },
        negativeTargets: {
          ...negativeTargets,
          counts: { total: targetList.length },
          sample: summarizeItems(
            targetList,
            ['targetId', 'expression', 'state', 'campaignId', 'adGroupId'],
            LIST_LIMIT
          )
        },
        budgetRules: {
          ...budgetRules,
          counts: { total: ruleList.length },
          sample: summarizeItems(
            ruleList,
            ['budgetRuleId', 'name', 'budgetIncreaseBy', 'performanceMeasureCondition', 'state'],
            LIST_LIMIT
          )
        }
      };
    })
  );

  server.registerTool(
    'inbound_shipment_overview',
    {
      description:
        "FBA inbound overview: recent inbound plans with shipment counts per plan. Use when checking what stock is in transit; use the fba inbound list/get tools for full plan or shipment detail. Requires marketplaceId (e.g. ATVPDKIKX0DER for amazon.com). Read-only.",
      inputSchema: z.object({ marketplaceId: z.string().min(1) }),
      annotations: { readOnlyHint: true, idempotentHint: true, openWorldHint: true, title: 'Inbound shipment overview' }
    },
    input => guardToolHandler(async () => {
      const rt = runtime();
      const plans = await section(() =>
        rt.fbaInbound.list(input.marketplaceId, LIST_LIMIT)
      );
      const planList =
        plans.ok && plans.data !== undefined
          ? pickList(plans.data, PLAN_KEYS)
          : [];

      // Shipment counts for the first few plans, in parallel.
      const planSummaries = await Promise.all(
        planList.slice(0, 5).map(async plan => {
          const planId = planIdOf(plan);
          if (!planId) return { plan, shipments: undefined };
          const shipments = await section(() =>
            rt.fbaInbound.listShipments(input.marketplaceId, planId)
          );
          const shipmentList =
            shipments.ok && shipments.data !== undefined
              ? pickList(shipments.data, SHIPMENT_KEYS)
              : [];
          return {
            plan,
            planId,
            shipmentCount: shipmentList.length,
            shipments: shipments.ok
              ? summarizeItems(
                  shipmentList,
                  ['shipmentId', 'shipmentName', 'shipmentStatus', 'destinationFulfillmentCenterId'],
                  5
                )
              : undefined,
            shipmentError: shipments.ok ? undefined : shipments.error
          };
        })
      );

      return {
        input,
        plans: {
          ...plans,
          counts: { total: planList.length },
          planSummaries
        }
      };
    })
  );

  server.registerTool(
    'promotion_analyzer',
    {
      description:
        "Promotion deep dive: full promotion with issues plus a summary of its first item selection. Use when auditing why a promotion underperforms; use get_promotion for promotion data alone and get_promotion_selection for selection items. Requires marketplaceId (e.g. ATVPDKIKX0DER for amazon.com) and promotionId. Read-only.",
      inputSchema: z.object({
        marketplaceId: z.string().min(1),
        promotionId: z.string().min(1)
      }),
      annotations: { readOnlyHint: true, idempotentHint: true, openWorldHint: true, title: 'Promotion analyzer' }
    },
    input => guardToolHandler(async () => {
      const rt = runtime();
      const promotion = await section(() =>
        rt.promotions.get(input.marketplaceId, input.promotionId, {
          includedData: ['ISSUES', 'SELECTION']
        })
      );

      // The selection fetch depends on selectionId/revisionId from get.
      let selection: Section = { ok: false, note: 'not attempted' };
      if (promotion.ok && promotion.data !== undefined) {
        const selections = findSelections(promotion.data);
        if (selections.length > 0) {
          const first = selections[0];
          const fetched = await section(() =>
            rt.promotions.getSelection(
              input.marketplaceId,
              input.promotionId,
              first.selectionId,
              first.revisionId,
              { limit: LIST_LIMIT }
            )
          );
          selection = fetched.ok
            ? {
                ...fetched,
                note: `First of ${selections.length} selection(s) (selectionId ${first.selectionId}, revisionId ${first.revisionId}).`
              }
            : fetched;
        } else {
          selection = {
            ok: false,
            note: 'No item selections found in the promotion response; get_promotion_selection needs a selectionId from get_promotion.'
          };
        }
      } else {
        selection = {
          ok: false,
          note: 'Selection summary skipped: get_promotion failed.',
          error: promotion.error
        };
      }

      return {
        input,
        promotion,
        selection
      };
    })
  );
}
