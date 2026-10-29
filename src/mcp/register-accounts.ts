import type { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { z } from 'zod';
import type { AmazonRegion } from '../core/types.js';
import { assertExecutionAllowed } from '../core/policy.js';
import { guardToolHandler } from './result.js';
import { getAmazonSession } from '../auth/context.js';
import { getSellerConnections, publicConnectionView } from '../auth/seller-connections.js';
import { getAddAccountLinkProvider } from '../auth/add-account-link.js';

export async function listConnectedSellers(): Promise<
  Array<{sellerId:string;label:string;marketplaceIds:string[];isPrimary:boolean}>
> {
  const ctx = getSellerConnections();
  if (ctx) return ctx.connections.map(publicConnectionView);
  // Local stdio mode is single-seller: report the configured seller.
  const session = getAmazonSession();
  if (!session) throw new Error('No authenticated Amazon session');
  return [{
    sellerId: session.sellerId,
    label: 'Default seller',
    marketplaceIds: [...session.marketplaceIds],
    isPrimary: true
  }];
}

export async function setPrimarySellerAccount(sellerId: string): Promise<
  Array<{sellerId:string;label:string;marketplaceIds:string[];isPrimary:boolean}>
> {
  const ctx = getSellerConnections();
  if (!ctx) {
    throw new Error(
      'set_primary_seller is only available in remote mode with multiple ' +
      'seller accounts; local stdio mode is single-seller.'
    );
  }
  const updated = await ctx.store.setPrimary(ctx.familyId, sellerId);
  return updated.map(publicConnectionView);
}

export async function getAddAccountLink(input: { label?: string; region?: AmazonRegion }): Promise<{
  authorizationUrl: string;
  expiresInMinutes: number;
  instructions: string;
}> {
  const context = getSellerConnections();
  if (!context) throw new Error('get_add_account_link requires an authenticated remote seller session');
  const provider = getAddAccountLinkProvider();
  if (!provider) throw new Error('Add-account linking is not configured on this server');
  const authorizationUrl = await provider({ familyId: context.familyId, label: input.label, region: input.region });
  return {
    authorizationUrl,
    expiresInMinutes: 10,
    instructions: 'Open the regional Seller Central link in your browser and approve the seller account. The single-use link expires in 10 minutes. Do not share the link.'
  };
}

export function registerAccountTools(server: McpServer): void {
  server.registerTool('get_add_account_link', {
    description: 'Get a single-use regional Seller Central authorization link to connect another seller account to the authenticated login. Choose region NA (default), EU or FE and optional label. The link expires in 10 minutes and requires browser consent. Does not change Amazon data by itself.',
    inputSchema: z.object({ label: z.string().trim().min(1).max(80).optional(), region: z.enum(['NA','EU','FE']).optional() }),
    annotations: { readOnlyHint: false, idempotentHint: false, openWorldHint: true, title: 'Get add-account link' }
  }, input => guardToolHandler(async () => getAddAccountLink(input)));

  server.registerTool('list_connected_sellers',{
    description:'List the Amazon seller accounts connected to this login: seller ID, label, marketplaces, and which is primary. Use this to discover available accounts before passing sellerId to other tools or to check which account is the default; use set_primary_seller to change the default. Takes no arguments. Read-only — never exposes tokens.',
    inputSchema:z.object({}),
    annotations: { readOnlyHint: true, idempotentHint: true, openWorldHint: false, title: 'List connected sellers' }
  },()=>guardToolHandler(async () => await listConnectedSellers()));

  server.registerTool('set_primary_seller',{
    description:'Change which connected seller account is the default for tool calls that omit sellerId. Use this to switch the default account; use list_connected_sellers to see all connected accounts first. Requires sellerId of a connected account and approved must be true. Mutating: changes account settings, not Amazon data. Requires owner approval — confirm with the user before calling.',
    inputSchema:z.object({
      sellerId:z.string().min(1),approved:z.literal(true)
    }),
    annotations: { destructiveHint: true, idempotentHint: true, openWorldHint: false, title: 'Set primary seller' }
  },input=>guardToolHandler(async () => {
    // Local account-settings mutation, not a live Amazon call — still gated
    // like every other mutating tool before any state can change.
    assertExecutionAllowed({risk:'reversible-write',approved:input.approved});
    return await setPrimarySellerAccount(input.sellerId);
  }));
}
