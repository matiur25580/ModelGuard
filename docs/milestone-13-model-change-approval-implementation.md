# M13 Implementation — Model Change Approval & Deployment Readiness

## Delivered
- Tenant-scoped change requests link one registered model, its current and proposed immutable versions, proposed-version evaluation evidence, immutable risk assessments, and (when policy requires it) security-review records.
- A deterministic policy derives the effective risk tier from linked risk assessments and computes required review sections from risk tier and intended-use classification.
- Change revisions are append-only. A new revision is created after rework/rejection; earlier revisions and decisions remain available in history.
- Approval and rejection decisions are immutable, attributed to a reviewer, and require a reasoned rationale.
- Reviewers cannot decide their own request, a model they own, or a change whose evaluation/risk/security evidence they submitted or reviewed.
- Approval requires all policy-mandated section statements, accepted linked risk assessments, and (where required) approved security reviews without open findings.
- Readiness is derived from complete evidence plus an approved independent decision. The system never deploys, trains, or executes a model.
- Tenant-scoped APIs, bounded pagination, conditional revision/decision updates, append-only audit events, and a React change-review workspace are included.

## Policy
Baseline sections: intended-use impact, dataset governance, evaluation interpretation, known limitations, and rollback plan.

Moderate-or-higher risk adds risk treatment. High/critical risk or high-impact/autonomous intended use adds security and human oversight. Critical risk and high-impact/autonomous intended use additionally require privacy impact documentation.

Risk tier is derived from the highest linked immutable risk assessment; clients cannot set or downgrade it.

## API
- `GET /api/v1/organizations/:organizationId/models/:modelId/change-requests`
- `POST /api/v1/organizations/:organizationId/models/:modelId/change-requests`
- `GET /api/v1/organizations/:organizationId/models/:modelId/change-requests/:requestId`
- `POST /api/v1/organizations/:organizationId/models/:modelId/change-requests/:requestId/revisions`
- `POST /api/v1/organizations/:organizationId/models/:modelId/change-requests/:requestId/decision`
- `GET /api/v1/organizations/:organizationId/models/:modelId/change-requests/:requestId/history`

## Boundaries
“Ready” is an internal governance state only. It is not legal or fairness certification, does not guarantee operational safety, and does not initiate production deployment. Evaluation metrics remain source-attributed and are not fabricated.
