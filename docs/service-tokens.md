# Service tokens (machine clients)

Long-lived bearer tokens for headless clients that cannot do the interactive
Seller Central OAuth sign-in — e.g. an OpenMausBot bot team.

## Security model (read this first)

- A service token is **authentication only**. On `/mcp` it behaves exactly
  like an OAuth access token: same ZonPilot plan budget (free = 50 calls/day),
  same seller binding, same per-tool approval gates.
- **Approval-gated (mutating) tools still require a single-use grant** issued
  via `POST /admin/approvals` and presented as `x-owner-approval-token`.
  A service token alone can NEVER perform them.
- Tokens are stored AES-GCM encrypted at rest (same envelope as OAuth tokens).
- The raw token is returned **once** at issuance and never again
  (`GET /admin/service-tokens` returns metadata only).
- Tokens are bound to one seller family (`familyId`). They cannot hop sellers.
- Revocation is immediate via `DELETE /admin/service-tokens/:id`.
- Default lifetime 365 days, configurable 1–3650 days via `ttlDays`.

## Issuing a token

Prerequisite: the seller must have completed the Seller Central authorize flow
at least once (any OAuth client), so a live family exists.

```bash
curl -s -X POST https://mcp.dhanasvi.com/admin/service-tokens \
  -H "Authorization: Bearer $OWNER_ADMIN_TOKEN" \
  -H 'Content-Type: application/json' \
  -d '{"name":"bhai-openmausbot","sellerId":"A3T093RIX54BCC"}'
# → { id, token, name, sellerId, clientId, expiresAt, warning }
```

`seller_not_connected` (404) means the seller has no live OAuth session yet.

## Using it from OpenMausBot

OpenMausBot → Plugins → MCP servers → Add server → **Connect to a URL**:

- URL: `https://mcp.dhanasvi.com/mcp`
- Type: **Streamable HTTP** (Codex bots have no SSE transport)
- Header: `Authorization: Bearer <token>` (one header per line)

Then **Test** (handshake + tool list), switch it on, and assign it to the bot
under the bot's Tools → Access → MCP servers. No app restart needed.

Custom MCP servers are never pre-approved in OpenMausBot: their tools route
through Allow/Deny permission cards (Claude) / on-request approval (Codex).

## Listing and revoking

```bash
curl -s https://mcp.dhanasvi.com/admin/service-tokens \
  -H "Authorization: Bearer $OWNER_ADMIN_TOKEN"
# → { tokens: [{ id, name, clientId, sellerId, familyId, scopes, createdAt, expiresAt }] }

curl -s -X DELETE https://mcp.dhanasvi.com/admin/service-tokens/<id> \
  -H "Authorization: Bearer $OWNER_ADMIN_TOKEN"
# → { id, revoked: true }
```

## Design notes

- Implemented on `AmazonOAuthStore` (`issueServiceToken`, `listServiceTokens`,
  `revokeServiceToken`, `findFamilyIdForSeller`) for both the file backend
  (production) and the Postgres backend.
- Token format `zst_<32 random bytes, base64url>`; `kind:'service'` on the
  access record distinguishes them from OAuth tokens.
- Live SP-API calls resolve through the seller-family connection store, so
  Amazon token refresh keeps working; the snapshot copied at issuance is only
  used to seed the family connection.
- Tests: `tests/service-tokens.test.ts` (issue/verify/list-hides-token/
  revoke/expiry/family lookup/OAuth isolation).
