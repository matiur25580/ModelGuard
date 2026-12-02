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

## Local development
1. Use Node.js 22+ and MongoDB (or Docker Compose).
2. Copy .env.example to .env and set a unique JWT_SECRET.
3. Run npm install, then npm run dev.

API health: http://localhost:4000/api/v1/health  
Web: http://localhost:5173

Validation: npm run typecheck, npm test, npm run build.

## Scope and safety
Evaluation and report references are metadata only; no artifact/report download, model execution, benchmark engine, automated fairness/security testing, drift detection, release approval, monitoring integration, or regulatory certification is implemented. Risk bands are a transparent register calculation, not a validated risk methodology. Metrics and evidence are user-supplied and not independently verified. Risk assessments are structured reviewer records, not a validated risk methodology or authorization to release a model. Metrics and evidence are not independently verified. Do not use this system as the sole basis for operational, safety, legal, or regulatory decisions.

This is not a compliance certification or a claim of production readiness. Configure TLS, secret management, monitoring, backup/restore, security review and operational controls before production use.
