import { AsyncLocalStorage } from 'node:async_hooks';

export interface AuthenticatedAmazonSession {
  sellerId: string;
  refreshToken: string;
  marketplaceIds: string[];
  selectedMarketplaceId?: string;
}

const storage = new AsyncLocalStorage<AuthenticatedAmazonSession>();

export function withAmazonSession<T>(
  session: AuthenticatedAmazonSession,
  fn: () => T
): T {
  return storage.run(session, fn);
}

export function getAmazonSession(): AuthenticatedAmazonSession | undefined {
  return storage.getStore();
}

export function requireAmazonSession(): AuthenticatedAmazonSession {
  const session = storage.getStore();
  if (!session) throw new Error('No authenticated Amazon session');
  return session;
}
