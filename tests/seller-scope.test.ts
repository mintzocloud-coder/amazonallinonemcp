import { describe, expect, it } from 'vitest';
import { join } from 'node:path';
import {
  sanitizeSellerId,
  sellerScopedPath
} from '../src/core/seller-scope.js';

describe('seller-scoped file paths',()=>{
  it('namespaces default stores by seller',()=>{
    expect(
      sellerScopedPath(
        undefined,
        'jobs.json',
        'SELLER_123',
        '/tmp/amazon-mcp'
      )
    ).toBe(
      join(
        '/tmp/amazon-mcp',
        'sellers',
        'SELLER_123',
        'jobs.json'
      )
    );
  });

  it('lets an explicitly configured path win for single-seller compatibility',()=>{
    expect(
      sellerScopedPath(
        '/legacy/shared/jobs.json',
        'jobs.json',
        'SELLER_123'
      )
    ).toBe('/legacy/shared/jobs.json');
  });

  it('strips path traversal and unsafe seller-id characters',()=>{
    expect(
      sanitizeSellerId('../../SELLER/../bad tenant')
    ).toBe('SELLERbadtenant');

    expect(
      sellerScopedPath(
        undefined,
        'audit.jsonl',
        '../../SELLER/../bad tenant'
      )
    ).toBe(
      join(
        '.data',
        'sellers',
        'SELLERbadtenant',
        'audit.jsonl'
      )
    );
  });

  it('rejects seller IDs that sanitize to empty',()=>{
    expect(()=>sanitizeSellerId('../..')).toThrow(/sellerId/);
  });
});
