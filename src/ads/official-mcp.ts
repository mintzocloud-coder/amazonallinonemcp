import type { AccessTokenProvider } from '../auth/lwa.js';
import type { AdsProfile } from './context.js';

export class AdsOfficialMcpScopeError extends Error {}

export class AdsOfficialMcpClient {
  constructor(
    private readonly tokenProvider: AccessTokenProvider,
    private readonly clientId: string,
    private readonly profiles: readonly AdsProfile[],
    private readonly baseUrl =
      process.env.ADS_MCP_BASE_URL ||
      'https://d3a0d0y2hgofx6.cloudfront.net'
  ) {}

  advertiserAccountIds(): string[] {
    return this.profiles
      .map(profile => profile.accountInfo?.id)
      .filter((id): id is string => Boolean(id));
  }

  async eligibilityPrograms(
    advertiserAccountId: string,
    skipAllBillingChecks = false
  ) {
    this.assertAdvertiserAccount(advertiserAccountId);
    return this.call('programs', {
      accessRequestedAccount: { advertiserAccountId },
      skipChecks: { skipAllBillingChecks }
    });
  }

  async productEligibility(
    advertiserAccountId: string,
    productDetailsList: unknown[],
    adType: 'sp' | 'sb' | 'sd',
    locale?: string
  ) {
    this.assertAdvertiserAccount(advertiserAccountId);
    return this.call('product_list', {
      accessRequestedAccount: { advertiserAccountId },
      productDetailsList,
      adType,
      locale
    });
  }

  async createCampaignReport(
    advertiserAccountId: string,
    reports: unknown[]
  ) {
    // Keep advertiserAccountId as a local authorization/scope assertion,
    // but do not inject it into the official reporting MCP request body.
    // The current reporting MCP schema accepts { reports }.
    this.assertAdvertiserAccount(advertiserAccountId);
    return this.call('create_campaign_report', { reports });
  }

  async createReport(
    advertiserAccountId: string,
    reports: unknown[]
  ) {
    this.assertAdvertiserAccount(advertiserAccountId);
    return this.call('create_report', { reports });
  }

  async retrieveReport(reportIds: string[]) {
    return this.call('retrieve_report', { reportIds });
  }

  private assertAdvertiserAccount(advertiserAccountId: string): void {
    const allowed = this.advertiserAccountIds();
    if (!allowed.includes(advertiserAccountId)) {
      throw new AdsOfficialMcpScopeError(
        `Advertiser account ${advertiserAccountId} is not linked to this seller Ads session`
      );
    }
  }

  private async call(tool: string, body: unknown): Promise<unknown> {
    const token = await this.tokenProvider.getAccessToken();
    const url = new URL(`/mcp/${encodeURIComponent(tool)}`, this.baseUrl);

    let response = await fetch(url, {
      method: 'POST',
      headers: {
        authorization: `Bearer ${token}`,
        'content-type': 'application/json',
        'amazon-advertising-api-clientid': this.clientId
      },
      body: JSON.stringify({ body })
    });

    if (response.status === 401) {
      this.tokenProvider.clear();
      const refreshed = await this.tokenProvider.getAccessToken();
      response = await fetch(url, {
        method: 'POST',
        headers: {
          authorization: `Bearer ${refreshed}`,
          'content-type': 'application/json',
          'amazon-advertising-api-clientid': this.clientId
        },
        body: JSON.stringify({ body })
      });
    }

    const raw = await response.text();
    let payload: unknown = raw;
    try { payload = raw ? JSON.parse(raw) : undefined; } catch {}

    if (!response.ok) {
      throw new Error(
        `Amazon Ads MCP ${tool} failed with ${response.status}: ` +
        (typeof payload === 'string' ? payload : JSON.stringify(payload))
      );
    }

    return payload;
  }
}
