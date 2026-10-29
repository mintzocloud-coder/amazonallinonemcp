/**
 * Remote MCP transport sessions are bearer-authenticated per HTTP request,
 * but a session ID must also be bound to its original OAuth tenant.
 * Never use the access token itself as the key: token refresh must not
 * invalidate an otherwise active transport for the same client/family.
 */
export interface McpSessionOwner {
  clientId: string;
  familyId?: string;
  sellerId: string;
}

export interface OwnedSessionTransport<T> {
  transport: T;
  ownerKey: string;
}

export function sessionOwnerKey(owner: McpSessionOwner): string {
  if (!owner.clientId || (!owner.familyId && !owner.sellerId)) {
    throw new Error('MCP session requires authenticated client and seller/family');
  }
  // Tagged tuple prevents collisions between legacy seller IDs and family IDs.
  return JSON.stringify([
    owner.clientId,
    owner.familyId ? ['family', owner.familyId] : ['seller', owner.sellerId]
  ]);
}

export function ownedSessionTransport<T>(
  sessions: ReadonlyMap<string, OwnedSessionTransport<T>>,
  sessionId: string | undefined,
  ownerKey: string
): T | undefined {
  if (!sessionId) return undefined;
  const entry = sessions.get(sessionId);
  // Unknown and other-tenant IDs intentionally have identical outcomes.
  return entry?.ownerKey === ownerKey ? entry.transport : undefined;
}
