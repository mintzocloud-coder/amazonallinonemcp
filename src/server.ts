import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { StdioServerTransport } from '@modelcontextprotocol/sdk/server/stdio.js';
import type { AmazonRuntime } from './runtime.js';
import { createLocalRuntime } from './runtime.js';
import { registerCommerceTools } from './mcp/register-commerce.js';
import { registerCompetitorTools } from './mcp/register-competitor.js';
import { registerListingTools } from './mcp/register-listings.js';
import { registerFinanceTools } from './mcp/register-finance.js';
import { registerLogisticsTools } from './mcp/register-logistics.js';
import { registerEngagementTools } from './mcp/register-engagement.js';
import { registerPromotionsTools } from './mcp/register-promotions.js';
import { registerAdsTools } from './mcp/register-ads.js';
import { registerServicesTools } from './mcp/register-services.js';
import { registerAccountTools } from './mcp/register-accounts.js';
import { registerMetaTools } from './mcp/register-meta.js';
import { registerRecommenderTools } from './mcp/register-recommender.js';
import { registerWorkflowTools } from './mcp/register-workflows.js';
import { registerPrompts } from './mcp/prompts.js';
import { adsRuntimeForCurrentSession } from './ads/runtime.js';

export function createMcpServer(runtime:()=>AmazonRuntime):McpServer {
  const server=new McpServer({name:'amazonallinonemcp',version:'0.2.0'});
  registerCommerceTools(server,runtime);
  registerCompetitorTools(server,runtime);
  registerListingTools(server,runtime);
  registerFinanceTools(server,runtime);
  registerLogisticsTools(server,runtime);
  registerEngagementTools(server,runtime);
  registerPromotionsTools(server,runtime);
  registerServicesTools(server,runtime);
  registerAccountTools(server);
  registerMetaTools(server);
  registerRecommenderTools(server);
  registerWorkflowTools(server,runtime);
  registerPrompts(server);
  registerAdsTools(server,adsRuntimeForCurrentSession);
  return server;
}

export async function startStdioServer():Promise<void> {
  const runtime=createLocalRuntime();
  const server=createMcpServer(()=>runtime);
  await server.connect(new StdioServerTransport());
}
