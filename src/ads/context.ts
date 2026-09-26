import { AsyncLocalStorage } from 'node:async_hooks';

export type AdsRegion = 'na' | 'eu' | 'fe';

export interface AdsProfile {
  profileId: string;
  countryCode: string;
  currencyCode?: string;
  timezone?: string;
  accountInfo?: {
    id?: string;
    marketplaceStringId?: string;
    name?: string;
    type?: string;
    subType?: string;
    validPaymentMethod?: boolean;
  };
}

export interface AdsSession {
  sellerId: string;
  refreshToken: string;
  region: AdsRegion;
  profiles: AdsProfile[];
  selectedProfileId?: string;
  linkedAt: string;
}

const storage = new AsyncLocalStorage<AdsSession>();

export function withAdsSession<T>(session: AdsSession, fn: () => T): T {
  return storage.run(session, fn);
}

export function getAdsSession(): AdsSession | undefined {
  return storage.getStore();
}

export function requireAdsSession(): AdsSession {
  const session = storage.getStore();
  if (!session) {
    throw new Error(
      'Amazon Ads is not linked for this seller. Complete the Ads OAuth linking flow first.'
    );
  }
  return session;
}
