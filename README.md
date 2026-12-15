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
12. **Audit and access control** — Tenant boundaries, role permissions and append-only events.

## Roadmap and production readiness
Existing milestone sections remain the implementation source of truth. Future candidates include artifact verification/storage, evaluation-engine integrations, automated monitoring adapters, incident notification, policy-as-code, model cards/export, observability and independent AI governance validation. These are not claimed as delivered.


## Milestone 16 — Rate limiting and security regression
- IP-based API, authentication, login and registration rate limits with standard headers and a stable 429 error response.
- Health checks and CORS preflight requests are excluded from the general API budget.
- Explicit trusted reverse-proxy hop configuration; arbitrary forwarded headers are not trusted by default.
- Regression coverage for rate-limit exhaustion, security headers, trusted-origin enforcement, authentication, refresh-token replay, authorization and tenant isolation.
- The default in-memory limiter is process-local; use a shared atomic store before multi-instance production deployment.

See [M16 rate-limiting and security regression documentation](docs/M16-rate-limiting-security-regression.md).


## Milestone 17 — Organization invitations and granular authorization
- Tenant-scoped invitations with seven-day expiry, one-time opaque tokens and SHA-256-only token storage.
- Authenticated acceptance requires the invited account email to match; acceptance atomically consumes the invitation and creates membership.
- Pending invitations can be listed, resent (rotating the token) or revoked by authorized organization members.
- Privileged owner/platform-administrator role assignment is owner-only; self-role changes and owner mutation are blocked pending ownership transfer.
- Member role changes use the existing centralized role-permission matrix; organization operations derive tenant membership from the authenticated user.
- Delivery is manual: the API returns the token once for an operator to deliver; no email integration is claimed.

See docs/M17-organization-invitations-authorization.md.


## Milestone 18 — Secure artifact and evidence storage
- Tenant-scoped artifact metadata linked to model versions and evaluation records.
- S3-compatible SigV4 presigned uploads/downloads; file bytes bypass the API and object keys are server-generated.
- Upload completion verifies object existence, size, MIME type, S3-validated SHA-256 checksum and matching metadata before the artifact is available.
- Short-lived upload URLs, MIME allowlist, size limits, granular artifact permissions and append-only audit events.
- Storage is an optional integration: without server-side bucket credentials, upload/download endpoints fail closed with 503.

See [M18 secure artifact and evidence storage documentation](docs/M18-secure-artifact-evidence-storage.md).


## Milestone 19 — Dataset lineage and provenance
- Tenant-scoped dataset registry with ownership, source type/reference, license and data classification.
- Immutable dataset versions capture SHA-256 content/schema digests, snapshot reference, collection time, row/size counts and transformation description.
- Dataset-version parent references form an auditable provenance DAG; parents must pre-exist and belong to the same tenant.
- Model versions can bind up to 50 exact dataset versions; evaluation evidence can reference only a dataset version already linked to its exact model version.
- Paginated dataset/version APIs, lineage traversal and append-only dataset provenance events.
- Dataset records contain metadata and references only; no dataset bytes are ingested, fetched or inspected.

See [M19 dataset lineage and provenance documentation](docs/M19-dataset-lineage-provenance.md).


## Milestone 20 — External evaluation ingestion
- Authenticated service-account ingestion endpoint for normalized external evaluation results.
- Tenant/model/version and optional dataset-version validation before evidence creation.
- Unique source-system + external-run identity and canonical payload SHA-256 digest provide idempotent replay handling; conflicting replays return 409.
- Evaluation evidence, ingestion provenance and model audit event are written atomically.
- Paginated ingestion history supports source-system filtering.
- Source-system labels are caller-asserted, not independently provider-attested. No webhook signature verification, provider connectors or model execution is claimed.

See [M20 external evaluation ingestion documentation](docs/M20-external-evaluation-ingestion.md).
