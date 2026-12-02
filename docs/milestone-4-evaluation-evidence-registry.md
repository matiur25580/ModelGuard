# Milestone 4 — Evaluation Evidence Registry

## Delivered
- Immutable, tenant-scoped evaluation evidence linked to an existing model and exact model version.
- Captures evaluation type, dataset reference, execution environment, evaluator, methodology, bounded numeric metrics, optional report reference and optional SHA-256 digest.
- Paginated evidence history per model and append-only model audit events.
- Every read/write requires an authenticated active organization membership and the appropriate permission.
- Version lookup is constrained by organization and model; a client cannot attach evidence to another tenant's version.

## API
| Method | Route | Permission |
|---|---|---|
| POST | `/api/v1/organizations/:organizationId/models/:modelId/evaluations` | `evaluations:submit` |
| GET | `/api/v1/organizations/:organizationId/models/:modelId/evaluations` | `models:read` |

Metrics are named numeric values with bounded keys and values. The evidence record is append-only. The service does not fetch external references, download reports, execute a model, or independently validate submitted metrics.

## Verification
Integration coverage includes evidence submission, tenant-scoped listing, and audit-event creation. Synthetic references should be used in development.
