# Architecture

## Safety-first request path

1. Bind seller and marketplace to the authenticated session.
2. Resolve SP-API region from marketplace ID.
3. Classify operation risk.
4. Validate schema and preconditions.
5. For writes, default to validation/dry-run where Amazon supports it.
6. Require explicit approval for real writes.
7. Apply operation-specific adaptive rate limits.
8. Execute with LWA auth, 401 refresh, and bounded retries.
9. Read back and verify postconditions.
10. Persist evidence and audit records.

## Long-running operations

Reports, feeds, Data Kiosk and asynchronous Amazon operations should return durable job IDs rather than holding an MCP request open for several minutes.

## Persistence

The default `STATE_BACKEND=file` mode is for one active server instance and
keeps OAuth, jobs and notification state in encrypted local files.

`STATE_BACKEND=distributed` provides the shared-state prerequisite for
active-active replicas:

- PostgreSQL stores encrypted Seller Central OAuth state, Amazon Ads sessions,
  durable jobs and notification events; notification claiming uses row locking
  with `SKIP LOCKED` so only one replica processes an event.
- PostgreSQL also stores append-only audit/evidence records. Audit payloads are
  digests/metadata, not raw restricted data.
- Redis stores mutation idempotency reservations, one-time approval replay
  records and shared SP-API/Ads rate-limit buckets. Mutation keys are reserved
  atomically before network execution.
- AWS KMS protects the AES-256 state-envelope data key. The encrypted data-key
  ciphertext is stored once in PostgreSQL; concurrent first replicas converge
  on the same key through a uniqueness race.
- OAuth pending/code consumption and refresh-grant rotation are atomic across
  replicas.

MCP Streamable HTTP transport sessions remain process-local, so an active-active
load balancer must use session affinity for a given `Mcp-Session-Id`.

No plaintext refresh tokens should be written to logs or repositories.
