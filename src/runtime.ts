import { GrantlessLwaTokenManager, LwaTokenManager } from './auth/lwa.js';
import { requireAmazonSession, type AuthenticatedAmazonSession } from './auth/context.js';
import { RestrictedDataTokenBroker } from './auth/restricted-data-token.js';
import { AmazonClient } from './core/amazon-client.js';
import { FileAuditStore } from './core/audit.js';
import { FileIdempotencyStore } from './core/idempotency.js';
import { FileJobStore } from './jobs/job-store.js';
import { AmazonAsyncJobsService } from './jobs/amazon-async-service.js';
import { OrdersV2026 } from './domains/orders-v2026.js';
import { FinancesV2024 } from './domains/finances-v2024.js';
import { TransfersService } from './domains/transfers.js';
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
import { CompetitorResearchService } from './domains/competitor-research.js';
import { CompetitorHistoryStore } from './domains/competitor-history.js';
import { NotificationDestinationsService } from './domains/notification-destinations.js';
import { SupplySourcesService } from './domains/supply-sources.js';
import { UploadsService } from './domains/uploads.js';
import { ReplenishmentService } from './domains/replenishment.js';
import { AwdService } from './domains/awd.js';
import { ShippingV2Service } from './domains/shipping-v2.js';
import { EasyShipService } from './domains/easy-ship.js';
import { ExternalFulfillmentService } from './domains/external-fulfillment.js';
import { SellerWalletService } from './domains/seller-wallet.js';
import { FbaInboundEligibilityService } from './domains/fba-inbound-eligibility.js';
import { MessagingService } from './domains/messaging.js';
import { MessagingAttachmentService } from './domains/messaging-attachments.js';
import { FulfillmentOutboundService } from './domains/fulfillment-outbound.js';
import { PromotionsService } from './domains/promotions.js';
import { AplusService } from './domains/aplus.js';
import { Invoices2026Service } from './domains/invoices-2026.js';
import { SolicitationsService } from './domains/solicitations.js';
import { ProductFeesService } from './domains/product-fees.js';
import { CustomerFeedbackService } from './domains/customer-feedback.js';
import { MerchantFulfillmentService } from './domains/merchant-fulfillment.js';
import { AesGcmEnvelope, decodeEncryptionKey } from './security/encrypted-store.js';
import { ServicesService } from './domains/services.js';
import { FileEventStore } from './events/store.js';
import { NotificationEventsService } from './events/service.js';
import { getDistributedState } from './distributed/state.js';
import { sellerScopedPath } from './core/seller-scope.js';

export interface RuntimeAppConfig {
  clientId: string;
  clientSecret: string;
}

export function appConfigFromEnv(env = process.env): RuntimeAppConfig {
  const clientId = env.LWA_CLIENT_ID;
  const clientSecret = env.LWA_CLIENT_SECRET;
  if (!clientId || !clientSecret) {
    throw new Error('LWA_CLIENT_ID and LWA_CLIENT_SECRET are required');
  }
  return { clientId, clientSecret };
}

export function createRuntimeForSession(
  session: AuthenticatedAmazonSession,
  app = appConfigFromEnv()
) {
  const tokenManager = new LwaTokenManager({
    clientId: app.clientId,
    clientSecret: app.clientSecret,
    refreshToken: session.refreshToken
  });
  const sellerId = session.sellerId;
  const distributed=getDistributedState();
  const audit = distributed?.auditStore ??
    new FileAuditStore(
      sellerScopedPath(
        process.env.AUDIT_LOG_PATH,
        'audit.jsonl',
        sellerId
      )
    );
  const sellerScope = { allowedMarketplaceIds: session.marketplaceIds };
  const mutationIdempotency = {
    store: distributed?.idempotencyStore ??
      new FileIdempotencyStore(
        sellerScopedPath(
          process.env.IDEMPOTENCY_LOG_PATH,
          'idempotency.jsonl',
          sellerId
        )
      ),
    sellerId,
    windowMs: Math.max(
      30_000,
      Number(process.env.IDEMPOTENCY_WINDOW_SECONDS || 900) * 1000
    )
  };
  const client = new AmazonClient(
    tokenManager,
    distributed?.spRateLimiter,
    { store: audit, sellerId },
    sellerScope,
    mutationIdempotency
  );
  const grantlessNotificationsClient = new AmazonClient(
    new GrantlessLwaTokenManager({
      clientId: app.clientId,
      clientSecret: app.clientSecret,
      scope: 'sellingpartnerapi::notifications'
    }),
    distributed?.spRateLimiter,
    { store: audit, sellerId },
    sellerScope,
    mutationIdempotency
  );
  const stateEnvelope=!distributed&&process.env.TOKEN_ENCRYPTION_KEY
    ? new AesGcmEnvelope(decodeEncryptionKey(process.env.TOKEN_ENCRYPTION_KEY))
    : undefined;
  const jobs = distributed?.jobStore ??
    new FileJobStore(
      sellerScopedPath(
        process.env.JOB_STORE_PATH,
        'jobs.json',
        sellerId
      ),
      stateEnvelope
    );
  const messaging = new MessagingService(client);
  const uploads = new UploadsService(client);
  const dataKiosk = new DataKioskService(client);
  const feeds = new ListingsFeedService(client);
  const notificationEventStore = distributed?.eventStore ??
    new FileEventStore(
      sellerScopedPath(
        process.env.NOTIFICATION_EVENT_STORE_PATH,
        'notification-events.json',
        sellerId
      ),
      stateEnvelope
    );
  const catalog = new CatalogService(client);
  const pricing = new PricingService(client);
  const reports = new ReportsService(client, jobs, sellerId);
  const notificationSubscriptions = new NotificationSubscriptionsService(client);
  const competitorHistory = new CompetitorHistoryStore(
    sellerId,
    process.env.COMPETITOR_HISTORY_PATH
  );
  const competitorResearch = new CompetitorResearchService(
    client,
    catalog,
    pricing,
    reports,
    notificationSubscriptions,
    competitorHistory,
    sellerId
  );

  return {
    session,
    orders: new OrdersV2026(client),
    finances: new FinancesV2024(client),
    transfers: new TransfersService(client),
    listings: new ListingsService(client, sellerId),
    feeds,
    sellers: new SellersService(client),
    catalog,
    productTypes: new ProductTypesService(client, sellerId),
    restrictions: new ListingRestrictionsService(client, sellerId),
    inventory: new InventoryService(client),
    dataKiosk,
    pricing,
    fees: new ProductFeesService(client),
    sales: new SalesService(client),
    customerFeedback: new CustomerFeedbackService(client),
    fbaInbound: new FbaInboundV2024(client),
    fbaInboundEligibility: new FbaInboundEligibilityService(client),
    merchantFulfillment: new MerchantFulfillmentService(client),
    services: new ServicesService(client),
    reports,
    notificationSubscriptions,
    competitorHistory,
    competitorResearch,
    notificationDestinations: new NotificationDestinationsService(grantlessNotificationsClient),
    supplySources: new SupplySourcesService(client),
    uploads,
    replenishment: new ReplenishmentService(client),
    awd: new AwdService(client),
    shipping: new ShippingV2Service(client),
    easyShip: new EasyShipService(client),
    externalFulfillment: new ExternalFulfillmentService(client),
    sellerWallet: new SellerWalletService(client),
    messaging,
    messagingAttachments: new MessagingAttachmentService(messaging, uploads),
    fulfillmentOutbound: new FulfillmentOutboundService(client),
    promotions: new PromotionsService(client),
    aplus: new AplusService(client),
    invoices: new Invoices2026Service(client),
    solicitations: new SolicitationsService(client),
    restrictedDataTokens: new RestrictedDataTokenBroker(client),
    notificationEvents: new NotificationEventsService(notificationEventStore, sellerId),
    asyncJobs: new AmazonAsyncJobsService(jobs, sellerId, dataKiosk, feeds),
    jobs
  };
}

export type AmazonRuntime = ReturnType<typeof createRuntimeForSession>;

export function runtimeForCurrentSession(): AmazonRuntime {
  return createRuntimeForSession(requireAmazonSession());
}

export function createLocalRuntime(env = process.env): AmazonRuntime {
  const refreshToken = env.LWA_REFRESH_TOKEN;
  const sellerId = env.SELLER_ID;
  const defaultMarketplaceId = env.DEFAULT_MARKETPLACE_ID || 'ATVPDKIKX0DER';

  if (!refreshToken || !sellerId) {
    throw new Error(
      'Local stdio mode requires LWA_REFRESH_TOKEN and SELLER_ID. Remote mode uses Seller Central OAuth instead.'
    );
  }

  return createRuntimeForSession({
    sellerId,
    refreshToken,
    marketplaceIds: [defaultMarketplaceId],
    selectedMarketplaceId: defaultMarketplaceId
  }, appConfigFromEnv(env));
}
