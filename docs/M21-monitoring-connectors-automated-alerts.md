# M21 — Monitoring connectors and automated alerts

## Delivered
- Tenant- and model-scoped generic monitoring connectors bound to one registered model version.
- Connector credentials are 256-bit random bearer secrets; only SHA-256 digests are stored. The secret is returned once at creation. Revoke is immediate.
- Provider-neutral ingestion accepts normalized event IDs, observation types, severity, timestamps, summaries and bounded numeric metrics.
- Connector event IDs are unique per connector. Identical retries return the original observation; a changed payload under the same event ID returns HTTP 409.
- Deterministic threshold rules support gt, gte, lt and lte operators. A matching rule creates an immutable alert, a normal ModelGuard incident, incident history and an audit event in the same MongoDB transaction as the observation and ingestion record.
- Rules can be enabled/disabled. Connector, rule, alert and incident reads are tenant-scoped.

## API
- POST /api/v1/organizations/:organizationId/models/:modelId/monitoring-connectors
- GET /api/v1/organizations/:organizationId/models/:modelId/monitoring-connectors
- PATCH /api/v1/organizations/:organizationId/monitoring-connectors/:connectorId/revoke
- POST /api/v1/organizations/:organizationId/models/:modelId/monitoring-alert-rules
- GET /api/v1/organizations/:organizationId/models/:modelId/monitoring-alert-rules
- PATCH /api/v1/organizations/:organizationId/models/:modelId/monitoring-alert-rules/:ruleId
- GET /api/v1/organizations/:organizationId/models/:modelId/monitoring-alerts
- POST /api/v1/monitoring-ingest/:connectorId (Authorization: Bearer <one-time connector secret>)

Connector creation requires a modelVersionId belonging to the selected model and organization. The returned ingestUrl and secret must be stored securely by the caller. Send a unique eventId, observationType, severity, summary and metrics map when ingesting.

## Security and operational boundaries
- Administrative endpoints require authenticated active organization membership and monitoring:write (or models:read for listing).
- Ingestion requires the connector-specific bearer secret. The raw secret is never persisted; rotate by revoking and creating a new connector.
- Connector is permanently bound to one tenant, model and model version. Client-supplied tenant/model identity is not accepted in ingestion payloads.
- All ingestion, observation, alert, incident and audit writes are transactional. Duplicate events are idempotent; conflicting replays are rejected.
- The generic connector is an ingestion boundary, not a native integration with MLflow, SageMaker, Datadog, Prometheus or other providers. Provider-specific adapters, HMAC webhooks, IP allowlists, outbound notifications, delivery retries, queues and dead-letter handling are not included.
- Alert thresholds are deterministic rules over submitted metrics; they do not compute drift or independently verify metric truth. Alerts create incidents for human review and do not trigger remediation, deployment or rollback.
- Use TLS, secret manager storage and rate limiting in deployment. The current API rate limiter is process-local; a shared store is required for multi-instance deployments.

## Validation
CI covers connector provisioning/revocation, tenant binding, secret handling, event idempotency, alert threshold evaluation, incident creation and cross-tenant rejection, alongside the existing typecheck, lint, tests and build.