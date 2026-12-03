# Milestone 11 — Corrective action effectiveness review

This milestone adds a post-verification observation and independent effectiveness decision to the M10 corrective-action workflow.

## Workflow

1. A corrective action must already be independently verified.
2. A reviewer records an observation window beginning no earlier than the verification timestamp.
3. The reviewer selects `effective`, `ineffective`, or `inconclusive`, documents the outcome, and supplies optional safe evidence pointers.
4. The review is stored as an immutable tenant-scoped record and emits a model audit event.

## API

- `GET /api/v1/organizations/:organizationId/models/:modelId/incidents/:incidentId/actions/:actionId/effectiveness-review`
- `POST /api/v1/organizations/:organizationId/models/:modelId/incidents/:incidentId/actions/:actionId/effectiveness-review`

## Controls

- Organization membership and permission middleware guard every route; organization identity is server-derived.
- The action, incident, and model must all belong to the selected tenant.
- The action must be verified. The action owner, creator, original verifier, and incident reporter cannot perform the effectiveness review.
- Evidence references are constrained to safe storage pointers; no upload or external integration is implied.
- A unique tenant/action index prevents competing reviews; immutable records preserve the decision history.
- An ineffective result is an auditable finding, not an automated model release block or certification.
