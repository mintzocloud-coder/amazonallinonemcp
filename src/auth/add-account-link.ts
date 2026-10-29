/**
 * Remote-server-only link provider. The caller's familyId comes exclusively
 * from the authenticated MCP request context, never from tool arguments.
 * Local stdio mode intentionally has no provider.
 */
import type { AmazonRegion } from '../core/types.js';

export type AddAccountLinkProvider = (input: {
  familyId: string;
  label?: string;
  region?: AmazonRegion;
}) => Promise<string>;

let provider: AddAccountLinkProvider | undefined;

export function setAddAccountLinkProvider(fn: AddAccountLinkProvider | undefined): void {
  provider = fn;
}

export function getAddAccountLinkProvider(): AddAccountLinkProvider | undefined {
  return provider;
}
