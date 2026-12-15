# M19 — Dataset lineage and provenance

## Delivered
- Tenant-scoped dataset registry with owner, purpose, source type/reference, license and classification.
- Immutable dataset-version snapshots with SHA-256 data/schema digests, source snapshot reference, collected timestamp, row/size counts and transformation description.
- Parent dataset-version references across datasets within the same tenant. Parents must pre-exist, making lineage edges append-only and preventing cycles through future-node references.
- Model versions bind up to 50 exact dataset versions; evaluation evidence may cite only a dataset version already bound to its exact model version.
- Paginated dataset and dataset-version listing, dataset history, bounded ancestry traversal (10 levels/100 nodes), and append-only dataset lineage events.
- No dataset payloads are uploaded, fetched, parsed or inspected in this milestone. Source references and digests are provenance metadata supplied by authorized users.

## API
- POST /api/v1/organizations/:organizationId/datasets
- GET /api/v1/organizations/:organizationId/datasets?page=1&limit=25
- GET /api/v1/organizations/:organizationId/datasets/:datasetId
- POST /api/v1/organizations/:organizationId/datasets/:datasetId/versions
- GET /api/v1/organizations/:organizationId/datasets/:datasetId/versions?page=1&limit=25
- GET /api/v1/organizations/:organizationId/datasets/:datasetId/versions/:versionId/lineage
- Model version registration accepts datasetVersionIds (maximum 50).
- Evaluation submission accepts datasetVersionId only when that exact dataset version is linked to the selected model version.

## Security and provenance boundaries
- All dataset reads/writes derive tenant membership from the authenticated user; client-supplied tenant IDs are checked against the active membership.
- Dataset owners must be active members of the same tenant.
- Parent dataset versions must belong to the same tenant. The graph API rechecks tenant scope on every traversal step and caps traversal depth/nodes.
- Dataset and dataset-version snapshots are immutable; lineage events are append-only.
- Source references are never dereferenced by the API. Do not put secrets, signed URLs or credentials in source references.
- A digest records a claimed content identity; this metadata-only milestone does not independently download or recompute dataset bytes. Use a trusted ingestion/attestation integration before treating the source digest as verified.
- Cross-tenant lineage, automated discovery, data catalog connectors, schema profiling, PII scanning, retention enforcement and dataset payload storage are not claimed.

## Validation
CI validates typecheck, lint, API integration tests and build. Tests cover tenant boundaries, dataset version ancestry, model-version binding and evaluation-to-dataset linkage.
