# Milestone 5 — Independent Risk Assessment

## Delivered
- Risk assessment records are linked to an evaluation evidence record belonging to the same model and organization.
- Reviewers record category, likelihood (1–5), impact (1–5), rationale, control states, decision and review notes.
- Score is deterministic: `likelihood × impact`.
- Bands: low 1–4, moderate 5–9, high 10–16, critical 17–25.
- Model owner and evaluation submitter are blocked from reviewing that evaluation (separation of duties).
- Risk assessments are append-only and produce model audit events.
- Tenant-scoped paginated risk history.

## API
| Method | Route | Permission |
|---|---|---|
| POST | `/api/v1/organizations/:organizationId/models/:modelId/risk-assessments` | `risk:review` |
| GET | `/api/v1/organizations/:organizationId/models/:modelId/risk-assessments` | `models:read` |

## Controls and decisions
Control states: `implemented`, `partial`, `not_implemented`, `not_applicable`. Reviewer decisions: `accepted`, `mitigation_required`, `rejected`. A decision is a recorded reviewer outcome, not a model-release approval.

## Limitations
The scoring rubric is a transparent workflow aid, not a validated enterprise risk methodology. No automated model testing, legal/privacy assessment, bias certification, control verification, remediation tracking, model execution, release gate, or regulatory certification is implemented. Submitted evidence is not independently verified. Do not use these records as the sole basis for production or safety decisions.
