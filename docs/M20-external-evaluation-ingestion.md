# M20 — External evaluation ingestion

## Delivered
- Authenticated ingestion of normalized evaluation results from trusted service accounts.
- Tenant-scoped validation of model, model version and optional dataset version; dataset references must be linked to the exact model version.
- Immutable EvaluationEvidence record, ExternalEvaluationIngestion provenance record and ModelAuditEvent created atomically.
- Unique (organization, sourceSystem, externalRunId) identity with canonical payload SHA-256 digest.
- Same-payload replay returns HTTP 200 with duplicate=true; same source/run ID with changed payload returns HTTP 409.
- Paginated ingestion history with optional source-system filter.

## API
- POST /api/v1/organizations/:organizationId/models/:modelId/external-evaluations
- GET /api/v1/organizations/:organizationId/models/:modelId/external-evaluations?page=1&limit=25&sourceSystem=mlflow

POST body includes sourceSystem, externalRunId, modelVersionId, optional datasetVersionId, evaluationType, datasetReference, environment, evaluator, methodology, metrics, optional reportReference/evidenceDigest/sourceTimestamp.

## Security and trust boundaries
- Endpoint requires normal authenticated organization membership and evaluations:submit permission; use a dedicated least-privilege service-account user/role for automation.
- Organization and model IDs are checked against the authenticated membership; client-supplied tenant identity is not trusted.
- Source-system and run identifiers are caller-asserted metadata, not independently verified provider identities.
- Payload digests are computed server-side from normalized input with metric keys sorted; they support idempotency and replay-conflict detection, not provider authenticity.
- This milestone does not implement webhook HMAC verification, provider OAuth, dedicated API-key issuance/rotation, external provider connectors, raw report download, or model execution. Those belong in the later enterprise integration framework.

## Validation
Integration tests cover successful ingestion, same-payload replay, conflicting replay and ingestion listing. CI validates typecheck, lint, tests and build.
