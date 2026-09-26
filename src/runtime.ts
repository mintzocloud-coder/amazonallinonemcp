import { LwaTokenManager } from './auth/lwa.js';
import { AmazonClient } from './core/amazon-client.js';
import { OrdersV2026 } from './domains/orders-v2026.js';
import { FinancesV2024 } from './domains/finances-v2024.js';
import { ListingsService } from './domains/listings.js';
import { ListingsFeedService } from './domains/feeds.js';

export function createRuntime(env = process.env) {
  const clientId = env.LWA_CLIENT_ID;
  const clientSecret = env.LWA_CLIENT_SECRET;
  const refreshToken = env.LWA_REFRESH_TOKEN;
  const sellerId = env.SELLER_ID;

  if (!clientId || !clientSecret || !refreshToken || !sellerId) {
    throw new Error(
      'LWA_CLIENT_ID, LWA_CLIENT_SECRET, LWA_REFRESH_TOKEN and SELLER_ID are required'
    );
  }

  const tokenManager = new LwaTokenManager({ clientId, clientSecret, refreshToken });
  const client = new AmazonClient(tokenManager);

  return {
    orders: new OrdersV2026(client),
    finances: new FinancesV2024(client),
    listings: new ListingsService(client, sellerId),
    feeds: new ListingsFeedService(client)
  };
}
