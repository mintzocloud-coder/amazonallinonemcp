import type { AccessTokenProvider } from '../auth/lwa.js';
import { fetchWithTimeout, LWA_REQUEST_TIMEOUT_MS } from '../core/fetch-timeout.js';

export interface AdsLwaCredentials {
  clientId: string;
  clientSecret: string;
  refreshToken: string;
}

export class AdsTokenManager implements AccessTokenProvider {
  private cached?: { token: string; expiresAt: number };

  constructor(private readonly credentials: AdsLwaCredentials) {}

  clear(): void {
    this.cached = undefined;
  }

  async getAccessToken(): Promise<string> {
    if (this.cached && this.cached.expiresAt - Date.now() > 300_000) {
      return this.cached.token;
    }

    const response = await fetchWithTimeout('https://api.amazon.com/auth/o2/token', {
      method: 'POST',
      headers: { 'content-type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({
        grant_type: 'refresh_token',
        refresh_token: this.credentials.refreshToken,
        client_id: this.credentials.clientId,
        client_secret: this.credentials.clientSecret
      })
    }, LWA_REQUEST_TIMEOUT_MS);

    if (!response.ok) {
      throw new Error(`Amazon Ads LWA refresh failed: ${response.status}`);
    }

    const data = await response.json() as {
      access_token: string;
      expires_in: number;
    };

    this.cached = {
      token: data.access_token,
      expiresAt: Date.now() + data.expires_in * 1000
    };
    return this.cached.token;
  }
}
