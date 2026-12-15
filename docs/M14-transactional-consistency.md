# M14 — Transactional Consistency and Audit Hardening

## Implementation scope

This branch introduces a shared MongoDB transaction boundary and applies it to workflows that persist business state alongside audit or lifecycle history.

### Transaction helper

- `apps/api/src/lib/mongoTransaction.ts` provides `withMongoTransaction`.
- The helper owns session creation, `withTransaction`, result propagation and guaranteed session cleanup.
- Callbacks must contain database work only. External side effects must use a persisted outbox record and execute after commit because the MongoDB driver may retry a transaction callback.

### Atomic workflows

The following workflows now commit their related records together:

- Organization creation and initial owner membership.
- Model registry creation and its audit event.
- Model version registration and its audit event.
- Evaluation evidence submission and its audit event.
- Risk assessment creation and its audit event.
- Security review creation and its audit event.
- Release decision creation and its audit event.
- Model-change request, first revision and submission event.
- Model-change revision, request pointer/status update and revision event.
- Model-change approval/rejection, immutable decision and lifecycle event.
- Monitoring observation and its audit event.
- Incident creation, incident event and audit event.
- Incident status transition, incident event and audit event.
- Corrective-action creation, lifecycle event and audit event.
- Corrective-action status transition, lifecycle event and audit event.
- Corrective-action effectiveness review and its audit event.

The M13 request/revision and decision flows retain tenant-scoped filters and compare-and-set state transitions inside the transaction. The unique index on `ModelChangeDecision(organization, request, revision)` remains the final database-level guard against duplicate decisions for one revision.

## Test infrastructure

MongoDB transactions require a replica set or a sharded cluster. The CI workflow now starts MongoDB 7 as a single-node replica set and sets `MONGODB_URI` with `replicaSet=rs0`.

Added integration coverage for:
- Successful transaction commit.
- Rollback after a later operation throws.
- Model-change submission rollback when lifecycle-event persistence fails.

## Operational constraints and remaining hardening

- Local integration tests must use a replica-set MongoDB URI; standalone MongoDB is not sufficient.
- Do not send emails, webhooks, queue messages or other external effects inside transaction callbacks. Persist an outbox record in the transaction before adding delivery workers.
- Existing audit/event schemas enforce application-level append-only behaviour through Mongoose middleware. This milestone does not yet provide cryptographic hash chaining, WORM storage or protection against privileged direct database modification.
- Concurrency, rollback and tenant-isolation checks must pass in GitHub Actions before this milestone is considered complete.
- Review the full API write-path inventory before merge; any new multi-document workflow must use the shared helper when its records must remain consistent.
