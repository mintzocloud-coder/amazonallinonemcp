/**
 * Assembles every Amazon API operation descriptor exported from src/domains and src/ads.
 *
 * Domain modules export their descriptors (individual `export const X = op(...)` constants
 * or `export const OPS = {...}` tables); this file collects them all into one inventory that
 * the contract-coverage guard compares against EXPECTED_CONTRACTS.
 *
 * IMPORTANT: if you add a new domain module that calls Amazon APIs, import its namespace here
 * and add it to MODULES. The guard test (tests/http-contract-coverage.test.ts) runs an
 * AST-based static scan (tests/http-contract/descriptor-inventory.ts) over every
 * src/domains/*.ts and src/ads/*.ts file and fails CI if any statically-declared
 * descriptor ID is missing from this inventory.
 */
import * as aplus from '../../src/domains/aplus.js';
import * as awd from '../../src/domains/awd.js';
import * as catalog from '../../src/domains/catalog.js';
import * as competitorResearch from '../../src/domains/competitor-research.js';
import * as customerFeedback from '../../src/domains/customer-feedback.js';
import * as dataKiosk from '../../src/domains/data-kiosk.js';
import * as easyShip from '../../src/domains/easy-ship.js';
import * as externalFulfillment from '../../src/domains/external-fulfillment.js';
import * as fbaInboundEligibility from '../../src/domains/fba-inbound-eligibility.js';
import * as fbaInboundV2024 from '../../src/domains/fba-inbound-v2024.js';
import * as feeds from '../../src/domains/feeds.js';
import * as financesV2024 from '../../src/domains/finances-v2024.js';
import * as fulfillmentOutbound from '../../src/domains/fulfillment-outbound.js';
import * as inventory from '../../src/domains/inventory.js';
import * as invoices2026 from '../../src/domains/invoices-2026.js';
import * as listingRestrictions from '../../src/domains/listing-restrictions.js';
import * as listings from '../../src/domains/listings.js';
import * as merchantFulfillment from '../../src/domains/merchant-fulfillment.js';
import * as messaging from '../../src/domains/messaging.js';
import * as notificationDestinations from '../../src/domains/notification-destinations.js';
import * as notificationSubscriptions from '../../src/domains/notification-subscriptions.js';
import * as ordersV2026 from '../../src/domains/orders-v2026.js';
import * as pricing from '../../src/domains/pricing.js';
import * as productFees from '../../src/domains/product-fees.js';
import * as productTypes from '../../src/domains/product-types.js';
import * as promotions from '../../src/domains/promotions.js';
import * as replenishment from '../../src/domains/replenishment.js';
import * as reports from '../../src/domains/reports.js';
import * as sales from '../../src/domains/sales.js';
import * as sellerWallet from '../../src/domains/seller-wallet.js';
import * as sellers from '../../src/domains/sellers.js';
import * as services from '../../src/domains/services.js';
import * as shippingV2 from '../../src/domains/shipping-v2.js';
import * as solicitations from '../../src/domains/solicitations.js';
import * as supplySources from '../../src/domains/supply-sources.js';
import * as transfers from '../../src/domains/transfers.js';
import * as uploads from '../../src/domains/uploads.js';
import * as adsClient from '../../src/ads/client.js';
import * as amc from '../../src/ads/amc.js';
import * as billing from '../../src/ads/billing.js';
import * as brandStores from '../../src/ads/brand-stores.js';
import * as marketingStream from '../../src/ads/marketing-stream.js';
import * as portfolios from '../../src/ads/portfolios.js';
import * as recommendations from '../../src/ads/recommendations.js';
import * as sbBudgetRules from '../../src/ads/sb-budget-rules.js';
import * as sbUnified from '../../src/ads/sb-unified.js';
import * as sdV3 from '../../src/ads/sd-v3.js';
import * as spBudgetRules from '../../src/ads/sp-budget-rules.js';
import * as spGuidance from '../../src/ads/sp-guidance.js';
import * as spNegatives from '../../src/ads/sp-negatives.js';
import * as spOptimizationRules from '../../src/ads/sp-optimization-rules.js';
import * as spRead from '../../src/ads/sp-read.js';
import * as spWrite from '../../src/ads/sp-write.js';

export interface OperationDescriptorLike {
  id: string;
  method: string;
  path: string;
}

const MODULES: Record<string, Record<string, unknown>> = {
  aplus,
  awd,
  catalog,
  competitorResearch,
  customerFeedback,
  dataKiosk,
  easyShip,
  externalFulfillment,
  fbaInboundEligibility,
  fbaInboundV2024,
  feeds,
  financesV2024,
  fulfillmentOutbound,
  inventory,
  invoices2026,
  listingRestrictions,
  listings,
  merchantFulfillment,
  messaging,
  notificationDestinations,
  notificationSubscriptions,
  ordersV2026,
  pricing,
  productFees,
  productTypes,
  promotions,
  replenishment,
  reports,
  sales,
  sellerWallet,
  sellers,
  services,
  shippingV2,
  solicitations,
  supplySources,
  transfers,
  uploads,
  adsClient,
  amc,
  billing,
  brandStores,
  marketingStream,
  portfolios,
  recommendations,
  sbBudgetRules,
  sbUnified,
  sdV3,
  spBudgetRules,
  spGuidance,
  spNegatives,
  spOptimizationRules,
  spRead,
  spWrite
};

function isDescriptor(v: unknown): v is OperationDescriptorLike {
  return (
    !!v &&
    typeof v === 'object' &&
    typeof (v as { id?: unknown }).id === 'string' &&
    typeof (v as { method?: unknown }).method === 'string' &&
    typeof (v as { path?: unknown }).path === 'string'
  );
}

/** Exported descriptor identifier names per module (kept for diagnostics; no consumer yet). */
export const EXPORTED_DESCRIPTOR_NAMES: Record<string, Set<string>> = {};
/** Module name for each descriptor id (used in guard failure messages). */
export const DESCRIPTOR_MODULE: Record<string, string> = {};

function collect(ns: Record<string, unknown>, moduleName: string): OperationDescriptorLike[] {
  const found: OperationDescriptorLike[] = [];
  const names = new Set<string>();
  const push = (name: string, v: OperationDescriptorLike) => {
    found.push(v);
    names.add(name);
    DESCRIPTOR_MODULE[v.id] = moduleName;
  };
  for (const [name, v] of Object.entries(ns)) {
    if (isDescriptor(v)) {
      push(name, v);
    } else if (v && typeof v === 'object' && !Array.isArray(v)) {
      // one level of nesting: `export const OPS = { list: op(...), ... }`
      for (const [innerName, inner] of Object.entries(v as Record<string, unknown>)) {
        if (isDescriptor(inner)) push(`${name}.${innerName}`, inner);
      }
    }
  }
  EXPORTED_DESCRIPTOR_NAMES[moduleName] = names;
  return found;
}

export const ALL_OPERATIONS: OperationDescriptorLike[] = (
  Object.entries(MODULES) as Array<[string, Record<string, unknown>]>
).flatMap(([name, ns]) => collect(ns, name));
