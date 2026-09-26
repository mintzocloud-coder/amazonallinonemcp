import { describe, expect, it } from 'vitest';
import { assertExecutionAllowed, PolicyError } from '../src/core/policy.js';

describe('write policy', () => {
  it('allows reads', () => {
    expect(() => assertExecutionAllowed({ risk: 'read' })).not.toThrow();
  });
  it('blocks writes without approval', () => {
    expect(() => assertExecutionAllowed({ risk: 'high-risk-write' })).toThrow(PolicyError);
  });
  it('allows previews without approval', () => {
    expect(() => assertExecutionAllowed({ risk: 'high-risk-write', dryRun: true })).not.toThrow();
  });
});
