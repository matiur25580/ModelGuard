# ModelGuard Milestones 8–9 — Monitoring & Incident Governance

## Milestone 8 — Monitoring and drift observation registry
- Append-only, tenant-scoped observations linked to an exact model version.
- Supported categories: performance, drift, data quality, availability and safety.
- Severity, source, observation time, bounded numeric metrics, summary and optional evidence reference.
- Paginated model-level history and model audit events.
- The API stores operator-entered observations; it does not connect to telemetry systems, calculate drift, run models or verify evidence.

## Milestone 9 — Incident lifecycle and history
- Tenant-scoped incident records linked to a model and optionally to a monitoring observation.
- Severity, category, detection source/time, description and impact summary.
- Validated lifecycle: open → investigating → mitigated → closed; mitigated may return to investigating; closed is terminal.
- Conditional status updates reject stale concurrent changes.
- Append-only incident events record creation and each status transition, actor, note and timestamp.
- Audit events capture incident creation and status changes.

## Security and data boundaries
- Organization scope is derived from authenticated membership; client-supplied organization identifiers are not trusted.
- Model, version and observation references are verified within the same organization and model.
- Read operations require models:read; writes require monitoring:write or incidents:manage.
- Incident and observation history is retained as immutable records; lifecycle status is the only mutable incident field.
- Evidence references are metadata only. No upload, dereference, download, automated telemetry, detector, remediation or rollback integration is included.

## Validation
- Schema tests cover accepted/rejected values, tenant-oriented indexes and event records.
- CI runs the repository's existing typecheck, tests and production build.
