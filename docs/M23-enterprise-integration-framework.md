# M23 — Enterprise integration framework

## Delivered in this milestone
- Organization-scoped integration credentials with a fixed, least-privilege `events:ingest` scope.
- 256-bit random bearer secrets; only SHA-256 digests are persisted. The plaintext secret is returned once at creation.
- Credential expiry (1–365 days), inventory, last-used metadata and immediate revocation.
- Provider-neutral, normalized event ingestion for model-version registration, evaluation completion, risk assessment, monitoring observation and incident lifecycle events.
- Tenant identity is derived exclusively from the credential record. The caller cannot submit or override an organization ID.
- Per-credential external event idempotency: identical retries return the original event; reusing an event ID with a different payload returns HTTP 409.
- Append-only integration event records and organization-level audit events for credential creation and revocation.

## API
- POST `/api/v1/organizations/:organizationId/integration-credentials` — create a credential (owner or platform administrator).
- GET `/api/v1/organizations/:organizationId/integration-credentials` — list credential metadata (never returns hashes or secrets).
- PATCH `/api/v1/organizations/:organizationId/integration-credentials/:credentialId/revoke` — revoke an active credential.
- POST `/api/v1/integration-ingest/:credentialId/events` — submit a normalized event using `Authorization: Bearer mg_int_...`.

Credential creation body: `{ "name": "Evaluation pipeline", "expiresInDays": 90 }`.
Event body: `{ "eventType": "evaluation.completed", "externalEventId": "run-123", "occurredAt": "2026-12-16T10:00:00.000Z", "payload": { "runId": "run-123" } }`.

## Security and operational boundaries
- Credentials are organization-bound and support only the explicit `events:ingest` scope. They are not user sessions and cannot call organization administration APIs.
- Store the one-time secret in a managed secret store. Rotate by creating a replacement credential and revoking the old one.
- The event registry is a durable normalized ingestion boundary, not a provider-specific adapter or a claim that ModelGuard has native integrations with MLflow, SageMaker, Datadog, Prometheus, Slack or other products.
- This milestone persists integration events for downstream governance workflows; it does not automatically mutate model/evaluation/incident records or deliver outbound webhooks.
- Configure TLS, centralized secret management, monitoring, backup/restore and a shared rate-limit store before production deployment.

## Validation
The M23 integration suite covers credential hashing, one-time secret exposure, event ingestion, idempotent retries, conflicting replay rejection, revocation and revoked-key rejection. CI is the authoritative source for typecheck, tests and build status.
