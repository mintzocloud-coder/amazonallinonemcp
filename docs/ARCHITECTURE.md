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

Production deployments must replace in-memory stores with durable encrypted adapters (Postgres/Redis + KMS or equivalent). No plaintext refresh tokens should be written to logs or repositories.
