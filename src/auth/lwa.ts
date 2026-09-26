export interface LwaCredentials {
  clientId: string;
  clientSecret: string;
  refreshToken: string;
}

export class LwaTokenManager {
  private cached?: { token: string; expiresAt: number };
  constructor(private readonly credentials: LwaCredentials) {}

  clear(): void { this.cached = undefined; }

  async getAccessToken(): Promise<string> {
    if (this.cached && this.cached.expiresAt - Date.now() > 300_000) return this.cached.token;
    const body = new URLSearchParams({
      grant_type: 'refresh_token',
      refresh_token: this.credentials.refreshToken,
      client_id: this.credentials.clientId,
      client_secret: this.credentials.clientSecret
    });
    const response = await fetch('https://api.amazon.com/auth/o2/token', {
      method: 'POST',
      headers: { 'content-type': 'application/x-www-form-urlencoded' },
      body
    });
    if (!response.ok) throw new Error(`LWA refresh failed: ${response.status}`);
    const data = await response.json() as { access_token: string; expires_in: number };
    this.cached = { token: data.access_token, expiresAt: Date.now() + data.expires_in * 1000 };
    return data.access_token;
  }
}
