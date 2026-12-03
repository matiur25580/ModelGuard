# M13 — Model Change Approval & Deployment Readiness Governance

## Outcome
Govern proposed model/version changes through documented impact assessment and independent approval before an organization marks them internally ready for controlled deployment.

## Acceptance criteria
- Create tenant-scoped change records linked to a registered model, current version, proposed version, and evaluation evidence.
- Capture change type, intended-use impact, dataset/evaluation references, known limitations, rollback plan, and versioned risk assessment.
- Enforce required review sections based on model risk tier and intended-use classification.
- Require independent model-risk approval or rejection with rationale; preserve all revisions and decisions.
- Derive readiness status only from completed required evidence and approved decisions; never trigger deployment.
- Add append-only audit events, optimistic concurrency, bounded APIs, change-review dashboard, and tests for policy determinism, reviewer separation, RBAC, and tenant isolation.

## Boundaries
No model training, inference, automated fairness/legal certification, external registry integration, or production deployment. Evaluation metrics remain source-attributed and are not fabricated.