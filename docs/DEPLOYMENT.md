# Production Deployment

## Security baseline

Remote mode intentionally fails closed unless all of the following are configured:

- HTTPS `MCP_SERVER_URL` (localhost is the only HTTP exception)
- LWA client ID and secret
- 32-byte `TOKEN_ENCRYPTION_KEY`
- `APPROVAL_MODE=runtime` (mandatory for every remote MCP deployment,
  including localhost/reverse-proxy deployments; `ALLOW_LEGACY_APPROVAL=true`
  cannot override it)
- 32+ byte `OWNER_APPROVAL_SECRET`
- 32+ character `OWNER_ADMIN_TOKEN`

Do not put credentials in the repository. Supply them through the deployment
platform's secret manager or an environment file outside source control.

## Container deployment

1. Copy `.env.example` to a protected deployment environment file.
2. Configure the Seller Central LWA application and redirect URI.
3. Generate independent random values for:
   - `TOKEN_ENCRYPTION_KEY`
   - `OWNER_APPROVAL_SECRET`
   - `OWNER_ADMIN_TOKEN`
4. Set `MCP_SERVER_URL` to the public HTTPS MCP URL.
5. Start with `docker compose up -d --build`.

The compose file mounts `/app/.data` as persistent state while running the
container root filesystem read-only and as a non-root user.

## TLS and reverse proxy

Terminate TLS at a trusted reverse proxy/load balancer and forward to port 3000.
Preserve the `Authorization`, `Mcp-Session-Id`, and
`X-Owner-Approval-Token` headers.

**Proxy trust / OAuth rate limiting:** `MCP_TRUST_PROXY_HOPS` defaults to
`0`. Leave it at `0` for direct connections, so a client-supplied
`X-Forwarded-For` header cannot spoof its source IP and evade rate limits.
Set it to `1` only when **all** incoming requests pass through one trusted
reverse proxy that overwrites or sanitizes untrusted forwarded headers.
For more proxy layers, configure the exact number of trusted hops (maximum 5)
and verify that the edge strips attacker-supplied forwarding headers.
With `0`, the OAuth rate limiter may reject proxied requests carrying
`X-Forwarded-For`; configure the trusted hop count before enabling traffic.
The Docker Compose backend port is bound to `127.0.0.1` on the host to
prevent bypassing Caddy when proxy trust is enabled. Never expose that port
publicly while `MCP_TRUST_PROXY_HOPS>0`.

Do not publish the container directly over plaintext HTTP.

### Domain deployment with automatic TLS (Caddy)

The repo ships a Caddy reverse proxy that obtains and renews Let's Encrypt
certificates automatically:

1. At your domain registrar, add a DNS **A record** for the chosen subdomain
   (recommended: `mcp.dhanasvi.com`) pointing at the host's public IP. Root
   domains work too, but a subdomain keeps the future website separate.
2. In `.env`, set:
   - `MCP_DOMAIN=mcp.dhanasvi.com` (must match the DNS record)
   - `MCP_SERVER_URL=https://mcp.dhanasvi.com` (the public MCP endpoint)
   - `LWA_REDIRECT_URI=https://mcp.dhanasvi.com/oauth/amazon/callback`
     (register this exact URI in the Seller Central LWA application;
     Ads uses `/oauth/ads/callback`)
   - `MCP_TRUST_PROXY_HOPS=1` when Caddy is the sole ingress, and keep
     the backend port inaccessible from the public network.
   - All secrets from the container-deployment checklist above.
3. Start with `docker compose --profile proxy up -d --build`.
4. Verify `https://mcp.dhanasvi.com/health` and `/ready` before linking sellers.

When the proxy profile is in use, the MCP container's port 3000 only needs to
be reachable by Caddy on the internal network; remove the host port mapping if
the host has no other local consumer.

## State and backups

Encrypted at rest with `TOKEN_ENCRYPTION_KEY`:

- MCP/Seller Central OAuth state
- Amazon Ads OAuth state
- durable report/Data Kiosk/feed jobs
- Amazon notification event payloads

Append-only metadata stores:

- audit/evidence digests
- mutation idempotency records
- approval replay records

Back up the persistent state volume and the encryption key separately. Losing the
key makes encrypted state unrecoverable. Storing the key beside the volume removes
most of the value of encryption.

### Restore procedure

Restore the persistent state only while the MCP server is stopped:

1. Stop the active container/process so no state files can change during restore.
2. Restore the complete persistent state volume (the compose deployment uses
   `/app/.data`) from the selected backup.
3. Restore the exact matching `TOKEN_ENCRYPTION_KEY` from the separate secret
   backup. Never generate a replacement key for existing encrypted state.
4. Keep the restored state private to the service account and start exactly one
   server instance.
5. Check `/ready`, then validate Seller Central OAuth, Ads linkage and durable
   job/notification reads before allowing writes.
6. If any encrypted store fails authentication/decryption, stop the service and
   re-check the backup/key pair. Do not let a fresh empty store overwrite the
   restored files.

CI includes a backup-delete-restore test covering Seller Central OAuth state,
Amazon Ads sessions, durable jobs and notification events with the same
encryption key.

The built-in file stores are designed for a single active server process. Do not
run multiple replicas against the same mounted files. A distributed persistence
adapter is required before active-active scaling.

## Distributed / active-active state

Use `STATE_BACKEND=distributed` before running more than one active server
replica. The distributed mode requires:

- `POSTGRES_URL` for shared encrypted OAuth, Ads, jobs and notification state,
  plus append-only audit/evidence records;
- `REDIS_URL` for atomic mutation reservations, approval replay prevention and
  shared SP-API/Ads rate-limit buckets;
- `STATE_KMS_KEY_ID` for the AWS KMS key that protects the shared AES-256
  envelope data key;
- optional `STATE_KMS_REGION` (otherwise `AWS_REGION` is used).

The service creates its required PostgreSQL tables on startup, including shared
seller-connection families, client plans and atomic UTC-day free-tier counters.
The database identity therefore needs schema/table/index creation permission for
the initial rollout and normal read/write permission afterward. Seller refresh
tokens remain AES-256-GCM encrypted inside PostgreSQL; all replicas share the
same KMS-protected envelope key. Never put these tokens into SQL logs.

The KMS workload identity needs `kms:GenerateDataKey` and `kms:Decrypt` on
the configured KMS key. On first startup, one replica generates an AES-256 data
key and stores only its KMS ciphertext in PostgreSQL. Concurrent first replicas
race through a unique metadata key; losers discard their generated plaintext
and decrypt the winning ciphertext. Plaintext state keys exist only in process
memory.

Redis should be deployed with authentication/TLS as appropriate and persistence
enabled for production. Approval replay keys and mutation reservations are
security state, not just a cache.

Notification processors use PostgreSQL row locks with `SKIP LOCKED`, so a
notification is claimed by only one replica. OAuth pending/code grants and
refresh-token rotation are also consumed atomically across replicas.

MCP Streamable HTTP transports remain process-local. Shared PostgreSQL/Redis
state does **not** make established transports portable between replicas.
Cloud Run's native session affinity uses a **cookie**, not `Mcp-Session-Id`
routing, and is explicitly best effort: scaling, capacity limits and instance
termination can break affinity. A ChatGPT/MCP client must also preserve that
cookie for affinity to help; do not assume it does. See Google's documentation:
https://docs.cloud.google.com/run/docs/configuring/session-affinity

**Cloud Run proxy trust:** Set `MCP_TRUST_PROXY_HOPS=1` only after
verifying the trusted ingress path and forwarded-header behavior. The default
is zero; never expose a second direct ingress path that bypasses the trusted
edge while forwarded headers are trusted.

**Cloud Run listener:** Cloud Run injects `PORT` (typically 8080) and the
container must listen on `0.0.0.0`, not `127.0.0.1`. When `K_SERVICE` is set,
the server defaults to `0.0.0.0` and prioritizes the injected `PORT` over
`MCP_HTTP_PORT`; an explicit loopback `MCP_HTTP_HOST` fails configuration
validation. Confirm the deployed revision listens on the configured container
port before running OAuth and MCP E2E checks.

**Cloud Run release gate:** Do not certify active-active Streamable HTTP sessions
on cookie affinity alone. For an initial release, constrain the service to one
active serving instance/revision and verify client reinitialization after a
cold start, forced restart and revision rollout. For true multi-instance
operation, implement and verify shared/routed MCP transport state or a tested
routing/reinitialization design. Verify real client behavior before scaling.

**Migration release gate:** Existing file-backed `seller-connections.enc` and
`client-plans.json` records are NOT imported automatically. Do not switch a live
installation to distributed mode until a separately reviewed, idempotent
migration has copied every family, primary selection, refresh token, plan and
UTC-day usage record, with counts and decryptability verified under a write
freeze. Run `npm run migrate:tenant-state` with `MIGRATION_WRITE_FROZEN=YES`,
`LEGACY_TOKEN_ENCRYPTION_KEY`, `POSTGRES_URL` and `STATE_KMS_KEY_ID` after
backing up both source files and the old key. Without explicit resume, the migration refuses any existing seller-family, client-plan **or usage** rows in the destination. `MIGRATION_RESUME=YES` is only
for an inspected partial import; it now rejects any existing seller-family or client-plan row that differs from the legacy snapshot rather than overwriting a rotated token, primary selection or plan change. Daily usage counters remain monotonic (maximum of old and imported counts). Never use it while application writes run. Keep the original encrypted backup and key for rollback. New installs
can start with empty distributed tenant state. A successful `/ready` response
is not migration or production certification.

Recommended rollout order:

1. Provision PostgreSQL, Redis and KMS with private network access.
2. Back up the current file-state deployment and keep its encryption key.
3. For an existing installation, perform and verify the explicit migration
   under a write freeze; **do not skip this step**.
4. Set `STATE_BACKEND=distributed` plus the three required backend variables.
5. Start one replica and verify `/ready`, OAuth, Ads linkage, seller connections,
   client plans, free-tier call accounting, jobs and notifications.
6. Run restart/reinitialization tests against the deployment environment.
   Do not add replicas until real-client multi-instance routing is certified;
   Cloud Run cannot route by `Mcp-Session-Id` and cookie affinity is best effort.
7. Keep write traffic gated by one-time owner approvals, and verify rollback
   before declaring a production release.

## Owner approvals

Production writes require a short-lived, one-time approval token.

Issue approvals only through the owner control plane:

`POST /admin/approvals`

with `Authorization: Bearer <OWNER_ADMIN_TOKEN>`.

The approval is bound to:

- tool name
- seller ID
- marketplace/profile/advertiser scope — required (`scopeId`, or `marketplaceId`
  as its alias); scope-less grants are no longer issued
- expiry
- one-time replay record

Then send the returned token in:

`X-Owner-Approval-Token`

on the MCP tool call.

A boolean `approved=true` alone is deliberately insufficient in remote
production mode.

## Amazon Ads

Link Ads separately after Seller Central authentication:

`GET /ads/link?region=na`

Use `eu` or `fe` when appropriate. Ads refresh tokens and profiles are stored
in the encrypted Ads store.

## Notifications

Configure one or more SQS sources in `NOTIFICATION_SQS_CONFIG_JSON`.

Each SQS queue URL must be assigned to **one seller only**. SQS messages are
consumed destructively; assigning one queue to multiple seller IDs can
misattribute notifications across tenants. Startup rejects duplicate queue URLs,
blank seller IDs and blank queue URLs. An empty source list disables polling
without starting a busy loop.

The SQS worker:

1. receives an Amazon notification,
2. durably encrypts/deduplicates it,
3. deletes the SQS message only after persistence,
4. optionally dispatches it to `NOTIFICATION_WEBHOOK_URL`,
5. retries failures and eventually dead-letters the local event.

Webhook payloads are PII-redacted and can be authenticated with the HMAC signature
in `X-AmazonAllInOneMCP-Signature`.

AWS credentials should come from the workload identity/instance role whenever
possible rather than static environment keys.

## Health and metrics

- `GET /health` — liveness
- `GET /ready` — readiness and enabled subsystems
- `GET /metrics` — Prometheus-format counters; requires
  `Authorization: Bearer <OWNER_ADMIN_TOKEN>`

Metrics never include seller IDs, payloads, order IDs, marketplace secrets, or
PII.

## Integration tests

Unit/contract tests never require Amazon credentials.

To run the explicit live smoke suite:

`RUN_AMAZON_INTEGRATION_TESTS=1 npm run test:integration`

Required local variables include the LWA application credentials, seller refresh
token, seller ID and default marketplace ID.

Never enable live integration tests in an untrusted pull-request workflow.
