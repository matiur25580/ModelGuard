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

## Milestone 3 — Model registry & version lineage\n- Tenant-scoped model registry with unique model keys, business purpose, model type, owner and lifecycle status.\n- Immutable version metadata with artifact digest, training-data reference, source-control commit and parent-version lineage.\n- Tenant-scoped model search, filtering, pagination, detail, version history and audit trail.\n- Active organization membership and explicit model/audit permissions on every endpoint.\n- Append-only version and audit records; archived models reject new versions.\n\nSee [Milestone 3 implementation notes](docs/milestone-3-model-registry-lineage.md).\n\n## Local development
1. Use Node.js 22+ and MongoDB (or Docker Compose).
2. Copy .env.example to .env and set a unique JWT_SECRET.
3. Run npm install, then npm run dev.

API health: http://localhost:4000/api/v1/health  
Web: http://localhost:5173

Validation: npm run typecheck, npm test, npm run build.

## Scope and safety
Dashboard records remain fictional. This milestone does not implement artifact storage or execution, evaluation engine, risk scoring, approval workflow, drift detection, monitoring integration, email invitations, SSO, MFA or regulatory certification. ModelGrant and separation-of-duties checks are authorization foundations only; no model-release decisions are performed. Do not use this milestone for operational model-release or safety decisions.

This is not a compliance certification or a claim of production readiness. Configure TLS, secret management, monitoring, backup/restore, security review and operational controls before production use.
