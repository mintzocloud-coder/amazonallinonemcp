# Production Deployment

## Security baseline

Remote mode intentionally fails closed unless all of the following are configured:

- HTTPS `MCP_SERVER_URL` (localhost is the only HTTP exception)
- LWA client ID and secret
- 32-byte `TOKEN_ENCRYPTION_KEY`
- `APPROVAL_MODE=runtime`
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

Do not publish the container directly over plaintext HTTP.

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

## Owner approvals

Production writes require a short-lived, one-time approval token.

Issue approvals only through the owner control plane:

`POST /admin/approvals`

with `Authorization: Bearer <OWNER_ADMIN_TOKEN>`.

The approval is bound to:

- tool name
- seller ID
- marketplace/profile/advertiser scope when supplied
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
