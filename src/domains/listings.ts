import type { AmazonClient } from '../core/amazon-client.js';
import type { OperationDescriptor } from '../core/types.js';
import { assertExecutionAllowed } from '../core/policy.js';

export type ListingPatch = {
  op: 'add' | 'replace' | 'delete' | 'merge';
  path: string;
  value?: unknown[];
};

const PATCH: OperationDescriptor = {
  id: 'listings.patchListingsItem.2021-08-01',
  method: 'PATCH',
  path: '/listings/2021-08-01/items/{sellerId}/{sku}',
  risk: 'reversible-write',
  defaultRatePerSecond: 5,
  defaultBurst: 10
};

const PUT: OperationDescriptor = {
  id: 'listings.putListingsItem.2021-08-01',
  method: 'PUT',
  path: '/listings/2021-08-01/items/{sellerId}/{sku}',
  risk: 'high-risk-write',
  defaultRatePerSecond: 5,
  defaultBurst: 10
};

export class ListingsService {
  constructor(private readonly client: AmazonClient, private readonly sellerId: string) {}

  patch(marketplaceId: string, sku: string, input: {
    productType: string;
    patches: ListingPatch[];
    approved?: boolean;
    validationPreview?: boolean;
  }) {
    const preview = input.validationPreview !== false;
    assertExecutionAllowed({ risk: PATCH.risk, approved: input.approved, dryRun: preview });

    const path = PATCH.path
      .replace('{sellerId}', encodeURIComponent(this.sellerId))
      .replace('{sku}', encodeURIComponent(sku));

    return this.client.request({ ...PATCH, path }, marketplaceId, {
      query: {
        marketplaceIds: marketplaceId,
        mode: preview ? 'VALIDATION_PREVIEW' : undefined
      },
      body: {
        productType: input.productType,
        patches: input.patches
      }
    });
  }

  put(marketplaceId: string, sku: string, input: {
    productType: string;
    attributes: Record<string, unknown>;
    approved?: boolean;
    validationPreview?: boolean;
  }) {
    const preview = input.validationPreview !== false;
    assertExecutionAllowed({ risk: PUT.risk, approved: input.approved, dryRun: preview });

    const path = PUT.path
      .replace('{sellerId}', encodeURIComponent(this.sellerId))
      .replace('{sku}', encodeURIComponent(sku));

    return this.client.request({ ...PUT, path }, marketplaceId, {
      query: {
        marketplaceIds: marketplaceId,
        mode: preview ? 'VALIDATION_PREVIEW' : undefined
      },
      body: {
        productType: input.productType,
        requirements: 'LISTING',
        attributes: input.attributes
      }
    });
  }
}
