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


---

## Milestone 12 — Corrective-action effectiveness portfolio oversight

**Implemented on `main`** and documented in [`docs/milestone-12-portfolio-oversight.md`](docs/milestone-12-portfolio-oversight.md).

- **Portfolio endpoint:** `GET /api/v1/organizations/:organizationId/models/:modelId/effectiveness-oversight`
- **Oversight:** Groups immutable human-entered effectiveness review outcomes and counts verified corrective actions that are still awaiting an effectiveness review. The API verifies model ownership within the authenticated organization.
- **Workspace:** The governance workspace displays effective, ineffective and inconclusive outcomes alongside verified actions awaiting review.
- **Governance boundary:** Outcomes remain human-entered evidence. An ineffective result does not automatically block release, certify model safety or trigger rollback or deployment.

The overview is derived from persisted tenant- or matter-scoped workflow records; it is an operational visibility feature, not an autonomous decision engine.

## Product brief and intended users
ModelGuard supports AI platform teams, model owners, risk reviewers, security/privacy reviewers, governance committees and auditors managing model lifecycle evidence and release-governance records.

## Enterprise capability map
- Tenant-scoped model registry and immutable version lineage.
- Evaluation evidence references and structured independent risk assessment.
- Security/privacy review with findings and treatment status.
- Deterministic release-readiness snapshots with separation of duties.
- Operator-entered monitoring observations and incident lifecycle history.

## Architecture and quality
React/TypeScript/Vite, Express/TypeScript, MongoDB/Mongoose and Zod validation. Preserve version/evaluation references and immutable reviewer decisions. Run `npm run typecheck`, `npm test` and `npm run build`; inspect CI independently.

## AI governance and safety boundaries
Evidence and metrics are user-supplied unless a verified integration is explicitly implemented. Risk scores are structured reviewer records, not validated universal risk measures. Monitoring observations do not imply automated drift detection. Release-readiness records do not deploy or activate a model. Do not use the system as the sole basis for safety, legal, employment or regulatory decisions; complete independent security, privacy and domain review.

## Illustrative dashboard gallery
The following 12 vertically arranged panels are **illustrative dashboard mockups** with fictional model names and metrics, not production screenshots or outputs from a running model evaluation engine.

![ModelGuard twelve illustrative dashboard screens](docs/assets/dashboard-gallery.svg)

1. **AI governance overview** — Model portfolio, ownership and review attention.
2. **Model registry** — Business purpose, model type, lifecycle and owner.
3. **Version lineage explorer** — Immutable version metadata and artifact provenance.
4. **Evaluation evidence register** — Evaluation method, dataset reference and reported metrics.
5. **Risk assessment workspace** — Likelihood, impact, control state and reviewer rationale.
6. **Security and privacy review** — Independent security/privacy findings and treatment.
7. **Release readiness gate** — Version-bound decision snapshots and approval conditions.
8. **Monitoring observations** — Operator-entered performance and availability observations.
9. **Drift and quality signals** — Recorded drift/data-quality signals, not automated detection.
10. **Incident lifecycle** — Incident severity, investigation and mitigation history.
11. **Governance decision history** — Transparent governance decisions and evidence references.
12. **M12 corrective-action effectiveness oversight** — Effectiveness outcomes and verified actions awaiting observation review.

## Roadmap and production readiness
Existing milestone sections remain the implementation source of truth. Future candidates include artifact verification/storage, evaluation-engine integrations, automated monitoring adapters, incident notification, policy-as-code, model cards/export, observability and independent AI governance validation. These are not claimed as delivered.
