# Security

- Never commit LWA secrets or refresh tokens.
- Production token/session stores must be encrypted at rest.
- PII must be minimized, redacted from logs, and access-controlled.
- Raw RDT values must not be exposed to the model/tool response surface.
- Destructive and financially consequential operations require approval.
- Every write should support idempotency where possible.
- Every write must have postcondition verification and an audit record.
- Marketplace and seller identifiers must be bound to the authenticated session, not accepted blindly from model text.
- Debug logging must use structured redaction before serialization.
