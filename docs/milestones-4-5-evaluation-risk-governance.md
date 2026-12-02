# ModelGuard Milestones 4–5: Evaluation Evidence & Risk Assessment

## Milestone 4 — Evaluation evidence registry

The API accepts a tenant member's structured evaluation record for a registered model version. Every record is linked to a model and version belonging to the authenticated organization and records evaluation type, dataset reference, environment, evaluator, methodology, bounded numeric metrics, optional report reference, and optional SHA-256 digest. Evidence is immutable after creation and is listed through tenant-scoped pagination. Submission adds an append-only model audit event.

Endpoints:
- POST /api/v1/organizations/:organizationId/models/:modelId/evaluations
- GET /api/v1/organizations/:organizationId/models/:modelId/evaluations?page=1&limit=20

Permission: evaluations:submit for writes; models:read for listing. Model owner/ML engineer and privileged owner/admin roles may submit. Organization membership is always resolved server-side.

## Milestone 5 — Independent risk assessment

A risk reviewer records category, likelihood (1–5), impact (1–5), rationale, control states/evidence references, decision and required review notes. Score is deterministic: likelihood × impact. Bands are low 1–4, moderate 5–9, high 10–16, critical 17–25. Assessments are immutable and auditable.

Endpoints:
- POST /api/v1/organizations/:organizationId/models/:modelId/risk-assessments
- GET /api/v1/organizations/:organizationId/models/:modelId/risk-assessments?page=1&limit=20

Permission: risk:review for writes; models:read for listing. The model owner and the evaluation submitter are prohibited from reviewing the evaluation (separation of duties). Risk reviewer and privileged owner/admin roles can record reviews. All resources are tenant-scoped.

## Web workspace

The selected model's workspace exposes evaluation submission, evidence history, independent risk review entry and assessment history. Forms are disabled when the user lacks the corresponding role or no model version/evaluation exists.

## Validation and limitations

- Input validation bounds strings, metrics, scores, and arrays.
- Version/model/evaluation references are checked within the authenticated tenant.
- Evaluation and risk records reject update/delete operations.
- No model is executed; no benchmark, fairness, security, privacy, robustness, or performance test is run by the platform.
- Metrics, evidence references and reviewer statements are user-supplied and not independently verified.
- Risk bands are a transparent register calculation, not a validated enterprise risk methodology.
- No automated mitigation tracking, model release approval, deployment gate, drift monitoring, compliance attestation, or regulatory certification is included.
- No artifact/report upload or download is implemented; references and digests are metadata only.

This milestone provides auditable workflow records, not authorization to deploy a model or proof of compliance.