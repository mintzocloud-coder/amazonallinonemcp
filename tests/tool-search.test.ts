import { describe, expect, it, vi } from 'vitest';
import type { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { registerMetaTools, searchCatalog } from '../src/mcp/register-meta.js';

// Mock the GENERATED catalog (not the real 277-tool file) with a small fixture.
vi.mock('../src/mcp/tool-catalog.generated.js', () => ({
  TOOL_CATALOG: [
    {
      name: 'get_order',
      description: 'Fetch one order by Amazon order id with line items and totals.'
    },
    {
      name: 'list_orders',
      description: 'Search orders by date range, status, and fulfillment channel.'
    },
    {
      name: 'get_order_items',
      description: 'List the line items of a single order.'
    }
  ],
  TOOL_COUNT: 3
}));

const fixture = [
  { name: 'get_order', description: 'Fetch one order by Amazon order id with line items and totals.' },
  { name: 'list_orders', description: 'Search orders by date range, status, and fulfillment channel.' },
  { name: 'get_order_items', description: 'List the line items of a single order.' }
];

describe('searchCatalog scoring', () => {
  it('ranks an exact name match above description/name-substring matches', () => {
    const hits = searchCatalog(fixture, 'get_order');
    expect(hits[0].name).toBe('get_order');
    expect(hits[0].score).toBeGreaterThan(hits[1].score);
  });

  it('requires ALL query words to match in the description tier', () => {
    const hits = searchCatalog(fixture, 'line items');
    const names = hits.map(h => h.name);
    // get_order and get_order_items mention both words; list_orders mentions neither.
    expect(names).toContain('get_order');
    expect(names).toContain('get_order_items');
    expect(names).not.toContain('list_orders');
  });

  it('respects the limit', () => {
    const hits = searchCatalog(fixture, 'order', 2);
    expect(hits).toHaveLength(2);
  });

  it('clamps the limit to the 50 maximum', () => {
    const big = Array.from({ length: 60 }, (_, i) => ({
      name: `tool_${i}_order`,
      description: 'Mentions order in the name tier.'
    }));
    expect(searchCatalog(big, 'order', 999)).toHaveLength(50);
  });

  it('returns an empty array for an empty query', () => {
    expect(searchCatalog(fixture, '')).toEqual([]);
    expect(searchCatalog(fixture, '   ')).toEqual([]);
  });

  it('returns an empty array when nothing matches', () => {
    expect(searchCatalog(fixture, 'zzz-no-such-thing')).toEqual([]);
  });
});

describe('registerMetaTools', () => {
  it('registers search_tools and answers through the mocked catalog', async () => {
    const calls: Array<{ name: string; handler: (input: any) => Promise<any> }> = [];
    const fakeServer = {
      registerTool: (name: string, _def: unknown, handler: (input: any) => Promise<any>) => {
        calls.push({ name, handler });
      }
    } as unknown as McpServer;

    registerMetaTools(fakeServer);
    expect(calls).toHaveLength(1);
    expect(calls[0].name).toBe('search_tools');

    const result = await calls[0].handler({ query: 'get_order', limit: 5 });
    // structuredContent is always an object per the MCP spec — arrays are
    // wrapped as { items } (see toolResult).
    const hits = (result.structuredContent as { items: Array<{ name: string; score: number }> }).items;
    expect(hits[0].name).toBe('get_order');
  });
});
