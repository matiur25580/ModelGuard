# ModelGuard

**Enterprise AI Model Governance & Lifecycle Workspace**

## Milestone 1 — Foundation
React + TypeScript + Vite, Express + TypeScript, MongoDB/Mongoose, Zod configuration, Helmet, explicit CORS, bounded JSON, API tests, Docker and GitHub Actions CI.

## Milestones 2–7 — Identity, model governance and release readiness
- Individual registration/login, bcrypt password hashes, short-lived JWT access tokens, opaque refresh-token rotation/revocation, MFA and session management.
- Tenant-scoped organizations, memberships, role permissions and hashed one-time invitations.
- Tenant-scoped model registry and immutable version lineage.
- Append-only evaluation evidence, deterministic independent risk assessments, security/privacy reviews and release-readiness decisions.
- Separation-of-duties controls and append-only audit records.

## Milestones 8–13 — Monitoring, incident and change governance
- Append-only model-version-bound monitoring observations and incident lifecycle history.
- Human-managed corrective actions with independent verification and effectiveness review.
- Model change requests, impact review, approval and deployment-readiness governance.
- These workflows record governance evidence; they do not execute models, deploy, rollback or automatically remediate.

## Milestones 14–17 — Enterprise security and organization management
- Transactional consistency for related governance writes and append-only audit events.
- TOTP MFA, encrypted MFA secrets, one-time recovery codes, refresh-session inventory and revocation.
- API rate limiting and security regression coverage.
- Tenant-scoped invitations with hashed tokens, expiry, role safeguards and revocation/resend.

## Milestones 18–20 — Evidence, dataset and external evaluation provenance
- Tenant-scoped private artifact storage metadata and verified upload completion.
- Dataset registry, immutable version lineage and provenance links.
- Authenticated external evaluation ingestion with server-computed payload digests and idempotent replay handling.

## Milestone 21 — Monitoring connectors and automated alerts
- Generic tenant-scoped bearer-secret connectors bound to a model version.
- Idempotent normalized monitoring event ingestion and append-only observations.
- Configurable deterministic metric threshold rules.
- Threshold matches create alerts, incidents, incident history and audit events transactionally.
- Provider-specific adapters, outbound notifications and automated remediation are not included.

## Milestone 22 — Incident notifications and SLA escalation
- Tenant/model-scoped notification and acknowledgement-SLA policies with severity-based deadlines and role-based escalation.
- Manual and monitoring-triggered incidents create SLA records and durable notification outbox entries transactionally.
- Background worker detects missed acknowledgement deadlines, records append-only breach/escalation history and retries in-app inbox delivery.
- Recipient-scoped notification inbox and read state; acknowledgement stops further escalation.
- Notifications are in-app only; email/SMS/chat transports and provider integrations are not included.

## Milestone 23 — Enterprise integration framework
- Organization-bound, least-privilege integration credentials with one-time secrets, expiry and revocation.
- Normalized external governance-event ingestion with tenant binding, idempotent replay handling and append-only records.
- Provider-specific adapters and outbound webhooks remain separate future work.

## Milestone 25 — Production operations and recovery readiness\n- Separate liveness and MongoDB-aware readiness probes, server-generated request correlation IDs and structured request logs.\n- Graceful SIGTERM/SIGINT shutdown with worker stop, HTTP drain, database disconnect and bounded timeout.\n- MongoDB backup/restore runbook, recovery drill and production operations checklist.\n- Backup execution, managed snapshots/PITR and production infrastructure remain operator/deployment responsibilities.\n\n## Local development
1. Use Node.js 22+ and MongoDB (or Docker Compose).
2. Copy .env.example to .env and set a unique JWT_SECRET.
3. Run npm install, then npm run dev.

API health: http://localhost:4000/api/v1/health  
Web: http://localhost:5173

Validation: npm run typecheck, npm test, npm run build.

## Scope and safety
ModelGuard is a governance evidence and workflow platform. Monitoring observations and external metrics are supplied by authorized users/connectors and are not independently verified. Threshold alerts create human-review incidents only. This is not a compliance certification or a claim of production readiness. Configure TLS, secret management, shared rate-limit storage, monitoring, backup/restore, security review and operational controls before production use.