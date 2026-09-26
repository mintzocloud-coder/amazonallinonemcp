import type { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { z } from 'zod';
import {
  TOOL_CATALOG,
  type ToolCatalogEntry
} from './tool-catalog.generated.js';
import { guardToolHandler } from './result.js';

export interface ToolSearchHit extends ToolCatalogEntry {
  score: number;
}

const MAX_LIMIT = 50;
const DEFAULT_LIMIT = 10;

function tokenize(query: string): string[] {
  return query.toLowerCase().split(/[^a-z0-9]+/).filter(Boolean);
}

// Score one catalog entry against the query words:
// exact name match (1000) > name contains all words (100+) >
// description contains all words (10+). Returns 0 for no match.
function scoreEntry(entry: ToolCatalogEntry, words: string[], normalizedQuery: string): number {
  const name = entry.name.toLowerCase();
  const description = entry.description.toLowerCase();
  if (tokenize(name).join(' ') === normalizedQuery) return 1000;
  if (words.every(word => name.includes(word))) return 100 + words.length;
  if (words.every(word => description.includes(word))) return 10 + words.length;
  return 0;
}

export function searchCatalog(
  catalog: ToolCatalogEntry[],
  query: string,
  limit: number = DEFAULT_LIMIT
): ToolSearchHit[] {
  const words = tokenize(query);
  if (words.length === 0) return [];
  const clamped = Math.max(1, Math.min(MAX_LIMIT, Math.floor(limit) || DEFAULT_LIMIT));
  const normalizedQuery = words.join(' ');
  const hits: ToolSearchHit[] = [];
  for (const entry of catalog) {
    const score = scoreEntry(entry, words, normalizedQuery);
    if (score > 0) hits.push({ ...entry, score });
  }
  hits.sort((a, b) => b.score - a.score || a.name.localeCompare(b.name));
  return hits.slice(0, clamped);
}

export function registerMetaTools(server: McpServer): void {
  server.registerTool('search_tools', {
    description: 'Search the full MCP tool catalog by keyword across tool names and descriptions; exact name matches rank first. Use this to FIND the right tool before calling one when you know the goal but not the name; do not guess tool names. Takes query (required) and limit (default 10, max 50); returns matches with descriptions and scores. Read-only.',
    inputSchema: z.object({
      query: z.string().min(1).describe('Keyword query over tool names and descriptions.'),
      limit: z.number().int().min(1).max(MAX_LIMIT).default(DEFAULT_LIMIT)
        .describe('Maximum number of matches to return.')
    }),
    annotations: { readOnlyHint: true, idempotentHint: true, openWorldHint: false, title: 'Search tools' }
  }, input => guardToolHandler(async () => searchCatalog(TOOL_CATALOG, input.query, input.limit)));
}
