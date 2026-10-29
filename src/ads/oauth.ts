import type { Request, Response } from 'express';
import type { AdsProfile, AdsRegion, AdsSession } from './context.js';
import type { AdsStore } from './store.js';
import { ADS_API_ENDPOINTS } from './client.js';
import { fetchWithTimeout, LWA_REQUEST_TIMEOUT_MS, ADS_REQUEST_TIMEOUT_MS } from '../core/fetch-timeout.js';

export interface AdsOAuthConfig {
  clientId: string;
  clientSecret: string;
  redirectUri: string;
  authorizeUrl?: string;
}

export class AdsOAuthController {
  constructor(
    private readonly config: AdsOAuthConfig,
    private readonly store: AdsStore
  ) {}

  async begin(
    sellerId: string,
    region: AdsRegion,
    res: Response
  ): Promise<void> {
    const state = await this.store.createPending(sellerId, region);
    const url = new URL(
      this.config.authorizeUrl ?? 'https://www.amazon.com/ap/oa'
    );
    url.searchParams.set('client_id', this.config.clientId);
    url.searchParams.set('scope', 'advertising::campaign_management');
    url.searchParams.set('response_type', 'code');
    url.searchParams.set('redirect_uri', this.config.redirectUri);
    url.searchParams.set('state', state);
    res.redirect(url.toString());
  }

  async callback(req: Request, res: Response): Promise<void> {
    const state = typeof req.query.state === 'string' ? req.query.state : undefined;
    const code = typeof req.query.code === 'string' ? req.query.code : undefined;

    if (!state || !code) {
      res.status(400).send('Missing Amazon Ads OAuth state or code');
      return;
    }

    try {
      // Pending-state lookup may fail on storage outages. Keep that failure
      // inside the callback's sanitized error boundary.
      const pending = await this.store.takePending(state);
      if (!pending) {
        res.status(400).send('Amazon Ads OAuth session expired');
        return;
      }

      const tokens = await this.exchangeCode(code);
      const profiles = await this.fetchProfiles(
        tokens.accessToken,
        pending.region
      );

      const session: AdsSession = {
        sellerId: pending.sellerId,
        refreshToken: tokens.refreshToken,
        region: pending.region,
        profiles,
        selectedProfileId: profiles[0]?.profileId,
        linkedAt: new Date().toISOString()
      };

      await this.store.setSeller(session);

      res
        .status(200)
        .type('text/plain')
        .send(
          `Amazon Ads linked successfully for seller ${pending.sellerId}. Profiles discovered: ${profiles.length}. You may close this window.`
        );
    } catch {
      // Never expose internal/provider error text in a public OAuth callback.
      res
        .status(500)
        .send('Amazon Ads authorization could not be completed. Please retry.');
    }
  }

  private async exchangeCode(
    code: string
  ): Promise<{ accessToken: string; refreshToken: string }> {
    const response = await fetchWithTimeout('https://api.amazon.com/auth/o2/token', {
      method: 'POST',
      headers: {
        'content-type': 'application/x-www-form-urlencoded'
      },
      body: new URLSearchParams({
        grant_type: 'authorization_code',
        code,
        redirect_uri: this.config.redirectUri,
        client_id: this.config.clientId,
        client_secret: this.config.clientSecret
      })
    }, LWA_REQUEST_TIMEOUT_MS);

    if (!response.ok) {
      throw new Error(
        `Amazon Ads OAuth token exchange failed: ${response.status}`
      );
    }

    const data = await response.json() as {
      access_token: string;
      refresh_token?: string;
    };

    if (!data.refresh_token) {
      throw new Error('Amazon Ads OAuth did not return a refresh token');
    }

    return {
      accessToken: data.access_token,
      refreshToken: data.refresh_token
    };
  }

  private async fetchProfiles(
    accessToken: string,
    region: AdsRegion
  ): Promise<AdsProfile[]> {
    const response = await fetchWithTimeout(
      new URL('/v2/profiles', ADS_API_ENDPOINTS[region]),
      {
        headers: {
          authorization: `Bearer ${accessToken}`,
          'amazon-advertising-api-clientid': this.config.clientId
        }
      },
      ADS_REQUEST_TIMEOUT_MS
    );

    if (!response.ok) {
      throw new Error(
        `Unable to discover Amazon Ads profiles: ${response.status}`
      );
    }

    const profiles = await response.json() as Array<{
      profileId: number | string;
      countryCode: string;
      currencyCode?: string;
      timezone?: string;
      accountInfo?: AdsProfile['accountInfo'];
    }>;

    return profiles.map(profile => ({
      profileId: String(profile.profileId),
      countryCode: profile.countryCode,
      currencyCode: profile.currencyCode,
      timezone: profile.timezone,
      accountInfo: profile.accountInfo
    }));
  }
}
