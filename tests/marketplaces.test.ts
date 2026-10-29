import { describe, expect, it } from 'vitest';
import { endpointForMarketplace, regionForMarketplace } from '../src/core/marketplaces.js';

describe('marketplace routing', () => {
  it('routes US to NA', () => {
    expect(regionForMarketplace('ATVPDKIKX0DER')).toBe('NA');
    expect(endpointForMarketplace('ATVPDKIKX0DER')).toContain('-na.');
  });
  it('routes India to EU region endpoint', () => {
    expect(regionForMarketplace('A21TJRUUN4KGV')).toBe('EU');
    expect(endpointForMarketplace('A21TJRUUN4KGV')).toContain('-eu.');
  });
  it('routes Brazil to NA, not EU', () => {
    expect(regionForMarketplace('A2Q3Y263D00KWC')).toBe('NA');
    expect(endpointForMarketplace('A2Q3Y263D00KWC')).toContain('-na.');
  });
  it('routes Ireland and South Africa to EU', () => {
    for (const marketplaceId of ['A28R8C7NBKEWEA', 'AE08WJ6YKNBMC']) {
      expect(regionForMarketplace(marketplaceId)).toBe('EU');
      expect(endpointForMarketplace(marketplaceId)).toContain('-eu.');
    }
  });
  it('routes Japan to FE', () => {
    expect(regionForMarketplace('A1VC38T7YXB528')).toBe('FE');
  });
});
