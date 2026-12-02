# ModelGuard

**Enterprise AI Model Governance & Lifecycle Workspace**

## Milestone 1 — Foundation
React + TypeScript + Vite, Express + TypeScript, MongoDB/Mongoose, Zod configuration, Helmet, explicit CORS, bounded JSON, API tests, Docker and GitHub Actions CI.

## Milestone 2 — Identity & tenant access
- Individual registration/login, bcrypt password hashes and short-lived HS256 JWT access tokens with issuer/audience/expiry validation.
- Opaque refresh tokens stored only as SHA-256 digests; HttpOnly cookie delivery, rotation, logout and replay-family revocation.
- Organization, membership, refresh-session and model-grant schemas with supporting indexes.
- Server-derived organization membership and centralized role/permission middleware.
- Organization/member administration with owner safeguards.
- React session bootstrap, protected workspace and organization chooser.

## Milestone 3 — Model registry & version lineage
- Tenant-scoped model registry with unique model keys, business purpose, model type, owner and lifecycle status.
- Immutable version metadata with artifact digest, training-data reference, source-control commit and parent-version lineage.
- Tenant-scoped model search, filtering, pagination, detail, version history and audit trail.
- Active organization membership and explicit model/audit permissions on every endpoint.
- Append-only version and audit records; archived models reject new versions.

## Milestone 4 — Evaluation evidence registry
- Append-only evaluation evidence linked to a model and a version in the same tenant.
- Records evaluation type, dataset reference, environment, evaluator, methodology, bounded numeric metrics, optional report reference and SHA-256 evidence digest.
- Tenant-scoped paginated history and model audit events.
- Evidence is supplied by an authorized user; the API does not execute models or verify external reports.

## Milestone 5 — Independent risk assessment
- Risk reviewer records category, likelihood and impact on a documented 1–5 scale.
- Transparent deterministic score = likelihood × impact; bands: low (1–4), moderate (5–9), high (10–16), critical (17–25).
- Control-state register, rationale, reviewer decision and required review notes are immutable.
- Separation of duties blocks the model owner and evaluation submitter from reviewing that evaluation.
- Tenant-scoped history and append-only audit events.


## Milestone 6 — Independent security & privacy review
- Version- and evaluation-scoped security/privacy review records across access control, data protection, dependency security, adversarial resilience, logging/retention and third-party domains.
- Reviewer-submitted findings include severity, treatment state, rationale and optional evidence reference.
- Approved reviews cannot contain open findings; review records are immutable and actor-attributed.
- Model owner and evaluation submitter cannot perform the review.

## Milestone 7 — Deterministic release readiness gate
- Independent release decision snapshots bind one model version, evaluation, security review and all risk assessments for that evaluation.
- Approval requires a non-archived model, an approved security review with no open findings, and at least one accepted low/moderate risk assessment.
- The approver must differ from the model owner, evaluation submitter, security reviewer and every risk reviewer.
- The server derives approved/rejected outcome and persists a check-by-check immutable decision snapshot and audit event.
- This is a governance decision record only; it does not deploy, activate, or change model lifecycle status.

## Milestone 8 — Monitoring and drift observations
- Append-only, version-scoped operator observations for performance, drift, data quality, availability and safety.
- Severity, source, timestamp, bounded numeric metrics and evidence-reference metadata.
- Tenant-scoped history and audit events; no live telemetry connector or automated detector is claimed.

## Milestone 9 — Incident lifecycle and history
- Tenant-scoped incidents with severity, category, source, detected time and impact summary.
- Validated open → investigating → mitigated → closed lifecycle; mitigated may return to investigating and closed is terminal.
- Append-only actor-attributed incident events and audit records; conditional status updates prevent stale concurrent transitions.
- Human-managed workflow only; no automated remediation or rollback.

## Milestone 10 — Incident corrective actions & independent verification

- Create tenant-scoped corrective actions against non-closed incidents, with priority, active organization assignee and due date.
- Assigned action owners start and submit work with a required completion summary and optional evidence-reference metadata.
- Independent organization members verify or request rework; the assignee and incident reporter are excluded from verification.
- Rework is explicit, verified/cancelled states are terminal, and closed incidents reject new actions.
- Append-only actor-attributed action events and model audit records preserve the remediation history.
- React incident workspace supports assignment, execution, evidence references and independent review.

See [Milestone 10 documentation](docs/milestone-10-incident-corrective-actions.md). This is a human-managed governance workflow only; no automated remediation, deployment, rollback, file upload or compliance certification is claimed.

## Local development
1. Use Node.js 22+ and MongoDB (or Docker Compose).
2. Copy .env.example to .env and set a unique JWT_SECRET.
3. Run npm install, then npm run dev.

API health: http://localhost:4000/api/v1/health  
Web: http://localhost:5173

Validation: npm run typecheck, npm test, npm run build.

## Scope and safety
Evaluation and report references are metadata only; no artifact/report download, model execution, evaluation engine, automated fairness/security testing, drift detection, release approval, monitoring integration, or regulatory certification is implemented. Risk assessments are structured reviewer records, not a validated risk methodology or authorization to release a model. Metrics and evidence are not independently verified. Do not use this system as the sole basis for operational, safety, legal, or regulatory decisions.

This is not a compliance certification or a claim of production readiness. Configure TLS, secret management, monitoring, backup/restore, security review and operational controls before production use.
