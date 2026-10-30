import { describe, expect, it } from 'vitest';
import { assertEmptyMigrationTarget } from '../src/distributed/migration-preflight.js';

const empty = { sellerFamilies: 0, clientPlans: 0, usageRows: 0 };

describe('legacy tenant migration target preflight', () => {
  it('allows a genuinely empty target without resume', () => {
    expect(() => assertEmptyMigrationTarget(empty, false)).not.toThrow();
  });

  const nonemptyTargets: Array<[string, typeof empty]> = [
    ['seller families', { ...empty, sellerFamilies: 1 }],
    ['client plans', { ...empty, clientPlans: 1 }],
    ['usage-only state', { ...empty, usageRows: 1 }],
    ['all three stores', { sellerFamilies: 1, clientPlans: 1, usageRows: 1 }]
  ];
  it.each(nonemptyTargets)('rejects a nonempty %s target without explicit resume', (_name, counts) => {
    expect(() => assertEmptyMigrationTarget(counts, false))
      .toThrow(/Target tenant state is nonempty/);
  });

  it('permits an inspected resume without dropping existing usage', () => {
    expect(() => assertEmptyMigrationTarget({ ...empty, usageRows: 5 }, true))
      .not.toThrow();
  });

  it.each([-1, 0.5, Number.NaN, Number.POSITIVE_INFINITY])(
    'rejects invalid target counts: %s',
    count => {
      expect(() => assertEmptyMigrationTarget({ ...empty, usageRows: count }, true))
        .toThrow(/Invalid migration target state counts/);
    }
  );
});
