import type { SellerCentralOAuthProvider } from './oauth-provider.js';

/**
 * Remote-server-only link provider. The caller's familyId comes exclusively
 * from the authenticated MCP request context, never from tool arguments.
 * Local stdio mode intentionally has no provider.
 */
export type AddAccountLinkProvider = (input: {
  familyId: string;
  label?: string;
}) => Promise<string>;

let provider: AddAccountLinkProvider | undefined;

export function setAddAccountLinkProvider(fn: AddAccountLinkProvider | undefined): void {
  provider = fn;
}

export function getAddAccountLinkProvider(): AddAccountLinkProvider | undefined {
  return provider;
}
