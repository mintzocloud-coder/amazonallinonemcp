import { LwaTokenManager } from './auth/lwa.js';
import { AmazonClient } from './core/amazon-client.js';
import { MemoryJobStore } from './jobs/job-store.js';
import { OrdersV2026 } from './domains/orders-v2026.js';
import { FinancesV2024 } from './domains/finances-v2024.js';
import { ListingsService } from './domains/listings.js';
import { ListingsFeedService } from './domains/feeds.js';
import { SellersService } from './domains/sellers.js';
import { CatalogService } from './domains/catalog.js';
import { ProductTypesService } from './domains/product-types.js';
import { ListingRestrictionsService } from './domains/listing-restrictions.js';
import { InventoryService } from './domains/inventory.js';
import { DataKioskService } from './domains/data-kiosk.js';
import { PricingService } from './domains/pricing.js';
import { SalesService } from './domains/sales.js';
import { FbaInboundV2024 } from './domains/fba-inbound-v2024.js';
import { ReportsService } from './domains/reports.js';
import { NotificationSubscriptionsService } from './domains/notification-subscriptions.js';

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
  const jobs = new MemoryJobStore();

  return {
    orders: new OrdersV2026(client),
    finances: new FinancesV2024(client),
    listings: new ListingsService(client, sellerId),
    feeds: new ListingsFeedService(client),
    sellers: new SellersService(client),
    catalog: new CatalogService(client),
    productTypes: new ProductTypesService(client, sellerId),
    restrictions: new ListingRestrictionsService(client, sellerId),
    inventory: new InventoryService(client),
    dataKiosk: new DataKioskService(client),
    pricing: new PricingService(client, sellerId),
    sales: new SalesService(client),
    fbaInbound: new FbaInboundV2024(client),
    reports: new ReportsService(client, jobs),
    notificationSubscriptions: new NotificationSubscriptionsService(client),
    jobs
  };
}
