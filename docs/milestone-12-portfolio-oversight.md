# M12 — Corrective-action effectiveness portfolio oversight

## Purpose
Provide model owners with a model-scoped summary of post-verification corrective-action effectiveness reviews and actions still awaiting an observation review.

## API
- `GET /api/v1/organizations/:organizationId/models/:modelId/effectiveness-oversight`
- Requires authenticated organization membership and `models:read`.
- Verifies model ownership in the organization, groups immutable review outcomes and counts verified actions without an effectiveness review.

## Workspace
The governance workspace displays effective, ineffective and inconclusive outcomes alongside verified actions awaiting review.

## Boundaries
Outcomes remain human-entered evidence. An ineffective result does not automatically block release, certify model safety or trigger rollback/deployment.
