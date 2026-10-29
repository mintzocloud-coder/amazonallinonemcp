import { describe, expect, it } from 'vitest';
import { ownedSessionTransport, sessionOwnerKey } from '../src/remote/session-owner.js';

describe('remote MCP transport tenant binding', () => {
  const owner = sessionOwnerKey({
    clientId: 'oauth-client-a',
    familyId: 'family-a',
    sellerId: 'seller-a'
  });
  const transport = { id: 'transport-a' };
  const sessions = new Map([['session-a', { transport, ownerKey: owner }]]);

  it('allows a refreshed bearer for the same OAuth client and family', () => {
    const sameFamily = sessionOwnerKey({
      clientId: 'oauth-client-a',
      familyId: 'family-a',
      sellerId: 'seller-b'
    });
    expect(ownedSessionTransport(sessions, 'session-a', sameFamily)).toBe(transport);
  });

  it('rejects another client, another family and an unknown session', () => {
    const otherClient = sessionOwnerKey({
      clientId: 'oauth-client-b',
      familyId: 'family-a',
      sellerId: 'seller-a'
    });
    const otherFamily = sessionOwnerKey({
      clientId: 'oauth-client-a',
      familyId: 'family-b',
      sellerId: 'seller-a'
    });
    expect(ownedSessionTransport(sessions, 'session-a', otherClient)).toBeUndefined();
    expect(ownedSessionTransport(sessions, 'session-a', otherFamily)).toBeUndefined();
    expect(ownedSessionTransport(sessions, 'not-found', owner)).toBeUndefined();
    expect(ownedSessionTransport(sessions, undefined, owner)).toBeUndefined();
  });

  it('isolates legacy sessions by seller and prevents family/seller tag collision', () => {
    const legacyA = sessionOwnerKey({ clientId: 'oauth-client-a', sellerId: 'seller-a' });
    const legacyB = sessionOwnerKey({ clientId: 'oauth-client-a', sellerId: 'seller-b' });
    const familyNamedLikeSeller = sessionOwnerKey({
      clientId: 'oauth-client-a',
      familyId: 'seller-a',
      sellerId: 'seller-b'
    });
    expect(legacyA).not.toBe(legacyB);
    expect(legacyA).not.toBe(familyNamedLikeSeller);
  });

  it('fails closed without a valid authenticated owner', () => {
    expect(() => sessionOwnerKey({ clientId: '', sellerId: 'seller-a' })).toThrow();
    expect(() => sessionOwnerKey({ clientId: 'client-a', sellerId: '' })).toThrow();
  });
});
