import type { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { z } from 'zod';
import { TOOL_CATALOG, type ToolCatalogEntry } from './tool-catalog.generated.js';
import { searchCatalog } from './register-meta.js';
import { guardToolHandler } from './result.js';

type Step = { tool: string; why: string };
type Guide = { keywords: string[]; title: string; summary: string; steps: Step[] };

/** Curated workflows; names must be present in the generated tool catalog. */
const GUIDES: Guide[] = [
  { keywords: ['sales drop', 'sales down', 'revenue drop', 'orders down', 'sale kam'],
    title: 'Diagnose falling sales', summary: 'Check sales, listing health and advertising in that order.',
    steps: [
      { tool: 'get_sales_metrics', why: 'Quantify the sales change.' },
      { tool: 'diagnose_listing', why: 'Check listing, price and review issues.' },
      { tool: 'advertising_health_snapshot', why: 'Check campaign and budget health.' }
    ] },
  { keywords: ['listing health', 'listing audit', 'asin check', 'listing problem'],
    title: 'Audit a listing', summary: 'Review listing health and customer feedback.',
    steps: [
      { tool: 'diagnose_listing', why: 'Start with a combined ASIN health check.' },
      { tool: 'get_listing', why: 'Inspect full listing details.' },
      { tool: 'get_item_review_topics', why: 'Find recurring review complaints.' }
    ] },
  { keywords: ['keyword', 'seo', 'search term', 'rank'],
    title: 'Research keywords', summary: 'Discover relevant terms and inspect existing ad targeting.',
    steps: [
      { tool: 'ads_sp_keyword_recommendations', why: 'Get Amazon keyword suggestions.' },
      { tool: 'competitor_keyword_rank', why: 'Compare competitor keyword rankings.' },
      { tool: 'ads_sp_list_keywords', why: 'Check current Sponsored Products keywords.' }
    ] },
  { keywords: ['ppc', 'ads', 'advertising', 'acos', 'campaign'],
    title: 'Audit advertising', summary: 'Inspect campaign performance before proposing changes.',
    steps: [
      { tool: 'advertising_health_snapshot', why: 'Start with account-level ads health.' },
      { tool: 'ads_sp_list_keywords', why: 'Review active keyword targeting.' }
    ] },
  { keywords: ['order problem', 'order issue', 'late order', 'missing order'],
    title: 'Investigate an order', summary: 'Trace an order and inspect details.',
    steps: [
      { tool: 'triage_order', why: 'Summarize order and fulfillment state.' },
      { tool: 'get_order', why: 'Inspect raw order details.' }
    ] },
  { keywords: ['inventory', 'stock', 'restock', 'out of stock'],
    title: 'Plan inventory', summary: 'Check current inventory and inbound stock.',
    steps: [
      { tool: 'get_inventory_summaries', why: 'Inspect available inventory.' },
      { tool: 'inbound_shipment_overview', why: 'Check units already inbound.' }
    ] },
  { keywords: ['review', 'rating', 'feedback'],
    title: 'Analyze reviews', summary: 'Understand customer feedback.',
    steps: [
      { tool: 'get_item_review_topics', why: 'Identify common review topics.' },
      { tool: 'get_item_review_trends', why: 'Track review trends.' }
    ] },
  { keywords: ['profit', 'margin', 'fees', 'pnl'],
    title: 'Analyze profitability', summary: 'Inspect finance and fee information.',
    steps: [
      { tool: 'get_finance_summary', why: 'Check account financials.' },
      { tool: 'estimate_fees_for_asin', why: 'Estimate Amazon fees for an ASIN.' }
    ] },
  { keywords: ['price', 'pricing', 'repric', 'buybox'],
    title: 'Review pricing', summary: 'Compare prices and listing health.',
    steps: [
      { tool: 'get_competitive_summary', why: 'Inspect competitive pricing.' },
      { tool: 'diagnose_listing', why: 'Review Buy Box and listing context.' }
    ] },
  { keywords: ['new product', 'launch', 'create listing', 'add product'],
    title: 'Launch a product', summary: 'Check for duplicates, then draft a listing.',
    steps: [
      { tool: 'search_listings', why: 'Check existing listings first.' },
      { tool: 'put_listing', why: 'Create a listing only with required owner approval.' }
    ] },
  { keywords: ['shipment', 'inbound', 'send to amazon'],
    title: 'Check inbound shipments', summary: 'Review shipment status.',
    steps: [{ tool: 'inbound_shipment_overview', why: 'Check inbound plans and shipments.' }] },
  { keywords: ['account', 'seller account', 'marketplace', 'connect seller'],
    title: 'Manage seller connections', summary: 'Review connected sellers or request an additional seller consent link.',
    steps: [
      { tool: 'list_connected_sellers', why: 'See connected seller accounts.' },
      { tool: 'get_add_account_link', why: 'Generate an additional-account consent link if requested.' }
    ] }
];

function words(value: string): string[] {
  return value.toLowerCase().split(/[^a-z0-9]+/).filter(Boolean);
}

export function recommendForTask(task: string): {
  guides: Array<{ title: string; summary: string; steps: Array<Step & { description: string }> }>;
  fallbackSearch?: Array<ToolCatalogEntry & { score: number }>;
  note: string;
} {
  const tokens = new Set(words(task));
  const catalog = new Map(TOOL_CATALOG.map(entry => [entry.name, entry]));
  const ranked = GUIDES.map(guide => {
    const score = guide.keywords.reduce((total, keyword) => {
      const parts = words(keyword);
      return total + (parts.every(part => tokens.has(part)) ? parts.length * 2 :
        parts.some(part => tokens.has(part)) ? 1 : 0);
    }, 0);
    return { guide, score };
  }).filter(item => item.score > 0).sort((a, b) => b.score - a.score).slice(0, 3);

  if (ranked.length === 0) {
    return {
      guides: [],
      fallbackSearch: searchCatalog(TOOL_CATALOG, task, 10),
      note: 'No curated workflow matched. Use search_tools for more results.'
    };
  }
  return {
    guides: ranked.map(({ guide }) => ({
      title: guide.title,
      summary: guide.summary,
      steps: guide.steps.filter(step => catalog.has(step.tool)).map(step => ({
        ...step,
        description: catalog.get(step.tool)?.description.slice(0, 160) ?? ''
      }))
    })),
    note: 'Follow the steps in order. Tools that modify Amazon data still require owner approval.'
  };
}

export function registerRecommenderTools(server: McpServer): void {
  server.registerTool('recommend_tools', {
    description: 'Recommend the right Amazon Seller MCP tools in order for a plain-language goal, such as sales dropped, listing audit, or PPC health. Takes task (required). Read-only: does not execute the suggested tools.',
    inputSchema: z.object({ task: z.string().min(3) }),
    annotations: { readOnlyHint: true, idempotentHint: true, openWorldHint: false, title: 'Recommend tools' }
  }, input => guardToolHandler(async () => recommendForTask(input.task)));
}
