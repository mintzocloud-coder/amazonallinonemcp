import { describe, expect, it } from 'vitest';
import type { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { z } from 'zod';
import { registerMetaTools } from '../src/mcp/register-meta.js';
import { guardToolHandler } from '../src/mcp/result.js';
import { AmazonHttpError } from '../src/core/amazon-client.js';

interface CapturedTool {
  name: string;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  config: any;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  handler: (...args: any[]) => any;
}

function makeFakeServer() {
  const tools: CapturedTool[] = [];
  const server = {
    tools,
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    registerTool(name: string, config: any, handler: (...args: any[]) => any) {
      tools.push({ name, config, handler });
      return { remove: () => {} };
    }
  };
  return { server: server as unknown as McpServer, tools };
}

describe('guardToolHandler wiring through registerTool', () => {
  it('registerMetaTools wires annotations + guard onto search_tools', async () => {
    const { server, tools } = makeFakeServer();
    // registerMetaTools takes only the server, like every register-* module
    registerMetaTools(server);
    const tool = tools.find(t => t.name === 'search_tools');
    expect(tool).toBeDefined();
    // Part 1: annotations present (local-only meta tool => openWorldHint false)
    expect(tool!.config.annotations).toMatchObject({
      readOnlyHint: true,
      idempotentHint: true,
      openWorldHint: false,
      title: 'Search tools'
    });
    // Part 2: handler is guard-wrapped; success path keeps the plain envelope
    const ok = await tool!.handler({ query: 'order', limit: 5 });
    expect(ok.isError).toBeUndefined();
    expect(ok.structuredContent).toBeDefined();
    expect(Array.isArray(ok.content)).toBe(true);
  });

  it('a throwing handler registered the registerTool way returns an actionable hint', async () => {
    const { server, tools } = makeFakeServer();
    // Same wiring pattern the register-*.ts files now use:
    // input => guardToolHandler(async () => <body that throws>)
    server.registerTool(
      'boom_throttle_probe',
      {
        description: 'Probe tool that always throws a throttling error. Read-only.',
        inputSchema: z.object({}),
        annotations: { readOnlyHint: true, idempotentHint: true, openWorldHint: true, title: 'Boom throttle probe' }
      },
      _input => guardToolHandler(async () => {
        throw new AmazonHttpError('Request was throttled by Amazon', 429, true);
      })
    );
    const tool = tools.find(t => t.name === 'boom_throttle_probe');
    expect(tool).toBeDefined();
    const result = await tool!.handler({});
    expect(result.isError).toBe(true);
    expect(result.structuredContent.errorClass).toBe('throttling');
    expect(result.structuredContent.hint).toContain('exponential backoff');
    const text = result.content[0].text as string;
    expect(text).toContain('Request was throttled by Amazon');
    expect(text).toContain('Hint:');
    expect(text).toContain('exponential backoff');
  });
});
