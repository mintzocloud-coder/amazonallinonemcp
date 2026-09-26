import type { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { z } from 'zod';
import type { AdsRuntime } from '../ads/runtime.js';
import { toolResult } from './result.js';

export function registerAdsTools(
  server: McpServer,
  runtime: () => AdsRuntime
): void {
  server.registerTool('ads_list_profiles', {
    description:
      'List Amazon Ads profiles discovered for the linked regional Ads account.',
    inputSchema: z.object({})
  }, async () => {
    const ads = runtime();
    return toolResult({
      region: ads.session.region,
      selectedProfileId: ads.session.selectedProfileId,
      profiles: ads.session.profiles
    });
  });

  server.registerTool('ads_refresh_profiles', {
    description:
      'Refresh Amazon Ads profiles from the linked regional endpoint. Read only.',
    inputSchema: z.object({})
  }, async () => {
    const ads = runtime();
    const profiles = await ads.client.listProfiles();
    return toolResult({
      region: ads.session.region,
      profiles
    });
  });

  server.registerTool('ads_profile_status', {
    description:
      'Show whether Amazon Ads is linked and which profile is currently selected.',
    inputSchema: z.object({
      profileId: z.string().optional()
    })
  }, async input => {
    const ads = runtime();
    const selected = input.profileId ?? ads.session.selectedProfileId;
    return toolResult({
      linked: true,
      region: ads.session.region,
      selectedProfileId: selected,
      profile:
        ads.session.profiles.find(p => p.profileId === selected) ?? null
    });
  });
}
