# Milestone 3 — Model Registry, Versioning & Lineage

## Delivered scope
- Organization-scoped model registry with unique tenant keys, business purpose, model type, owner and lifecycle status.
- Owner must be an active member of the same organization; owner identity is never trusted from a client without membership validation.
- Version records with framework/runtime metadata, artifact URI and optional SHA-256 digest, training-data reference, source-control commit, change summary and optional parent-version lineage.
- Model versions and model audit events are append-only at the Mongoose model layer.
- Tenant-scoped list/search/filter/pagination, detail/version history and audit endpoints.
- Explicit permissions: model reads require `models:read`, registry/version writes require `models:manage`, audit history requires `audit:read`.
- Archived models reject new version registrations.

## API
All routes require a bearer access token and active membership in the path organization.
| Method | Route | Permission |
|---|---|---|
| GET / POST | `/api/v1/organizations/:organizationId/models` | `models:read` / `models:manage` |
| GET | `/api/v1/organizations/:organizationId/models/:modelId` | `models:read` |
| POST | `/api/v1/organizations/:organizationId/models/:modelId/versions` | `models:manage` |
| GET | `/api/v1/organizations/:organizationId/models/:modelId/audit` | `audit:read` |

## Integrity and security
- Organization is derived from the verified user's persisted active membership.
- Model and parent-version lookups are constrained by both organization and model.
- Compound unique indexes prevent duplicate model keys per tenant and duplicate version labels per model.
- Version/audit update and delete operations are blocked at the model layer.
- Artifact URI and training-data reference are metadata only. No artifact download, upload, execution or external URI dereference is implemented.

## Limitations
This milestone does not execute models, validate artifact contents, calculate model risk, run evaluations, approve releases, detect drift or provide regulatory certification. Artifact references are untrusted metadata and must not be fetched by the API. Dashboard metrics remain fictional. Use synthetic metadata only until a separate security, retention and operational review is completed.
