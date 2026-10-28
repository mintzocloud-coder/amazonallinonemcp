import { describe, expect, it } from 'vitest';
import { TOOL_CATALOG } from '../src/mcp/tool-catalog.generated.js';
import { recommendForTask } from '../src/mcp/register-recommender.js';

describe('recommend_tools', () => {
  it('returns an ordered sales diagnostic workflow using registered tools', () => {
    const result = recommendForTask('Why did sales drop?');
    expect(result.guides.length).toBeGreaterThan(0);
    const names = new Set(TOOL_CATALOG.map(tool => tool.name));
    for (const guide of result.guides) {
      for (const step of guide.steps) {
        expect(names.has(step.tool)).toBe(true);
        expect(step.description.length).toBeGreaterThan(0);
      }
    }
  });

  it('falls back to catalog search when no guide matches', () => {
    const result = recommendForTask('unmatched_specialized_request_zzzz');
    expect(result.guides).toEqual([]);
    expect(result.fallbackSearch).toBeDefined();
  });

  it('recommends account-link tool for connecting another seller', () => {
    const result = recommendForTask('connect seller account');
    expect(result.guides.flatMap(g => g.steps.map(s => s.tool))).toContain('get_add_account_link');
  });
});
