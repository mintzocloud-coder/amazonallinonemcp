import type { AmazonRegion } from './types.js';

const EU = new Set([
  'A1F83G8C2ARO7P','A1PA6795UKMFR9','A13V1IB3VIYZZH','APJ6JRA9NG5V4','A1RKKUPIHCS9HS',
  'A1805IZSGTT6HS','A2NODRKZP88ZB9','A1C3SOZRARQ6R3','AMEN7PMS3EDWL','A28R8C7NBKEWEA','AE08WJ6YKNBMC',
  'A33AVAJ2PDY3EV','ARBP9OOSHTCHU','A17E79C6D8DWNP','A2VIGQ35RCS4UG','A21TJRUUN4KGV'
]);
const FE = new Set(['A1VC38T7YXB528','A39IBJ37TRP1C6','A19VAU5U5O7RUS']);

export function regionForMarketplace(marketplaceId: string): AmazonRegion {
  if (EU.has(marketplaceId)) return 'EU';
  if (FE.has(marketplaceId)) return 'FE';
  return 'NA';
}

export function endpointForRegion(region: AmazonRegion): string {
  switch (region) {
    case 'EU': return 'https://sellingpartnerapi-eu.amazon.com';
    case 'FE': return 'https://sellingpartnerapi-fe.amazon.com';
    default: return 'https://sellingpartnerapi-na.amazon.com';
  }
}

export function endpointForMarketplace(marketplaceId: string): string {
  return endpointForRegion(regionForMarketplace(marketplaceId));
}
