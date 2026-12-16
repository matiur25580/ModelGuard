# M22 — Incident notifications and SLA escalation

## Delivered
- Tenant/model-scoped incident notification and acknowledgement-SLA policies.
- Severity-specific acknowledgement deadlines, escalation interval, maximum escalation levels, and role-based notification/escalation recipients.
- Every newly created incident receives an SLA record and initial in-app notification outbox entries in the same MongoDB transaction unless the model's policy is explicitly disabled. Defaults without a policy: low 240 minutes, moderate 120, high 60 and critical 15.
- Acknowledging an incident through the existing `open -> investigating` transition records the authenticated member and append-only SLA history, and stops future escalation.
- A background worker runs every 30 seconds, detects missed acknowledgement deadlines, records breach/escalation history and queues in-app notifications.
- Durable outbox processing uses atomic leases, idempotent inbox upserts, exponential retry and a five-attempt terminal failure limit. Each escalation level has a distinct idempotency key.
- Tenant- and recipient-scoped in-app inbox with unread counts and mark-as-read support.

## API
- GET /api/v1/organizations/:organizationId/models/:modelId/incident-notification-policy
- PUT /api/v1/organizations/:organizationId/models/:modelId/incident-notification-policy
- GET /api/v1/organizations/:organizationId/models/:modelId/incidents/:incidentId/sla
- GET /api/v1/organizations/:organizationId/incident-notifications?page=1&limit=25&unreadOnly=true
- PATCH /api/v1/organizations/:organizationId/incident-notifications/:notificationId/read

Policy updates require `incidents:manage`. Policy, SLA history and inbox reads require authenticated organization membership and `models:read`. Incident creation and acknowledgement use the existing operations APIs.

## Security and operational boundaries
- Inbox reads and updates always constrain both organization and authenticated recipient. SLA reads verify that the incident belongs to the requested tenant and model.
- SLA history is append-only. Policy changes, acknowledgements, breaches and escalation changes produce audit evidence.
- Notifications in this milestone are delivered to ModelGuard's in-app inbox. Email, SMS, Slack, Teams, PagerDuty and other external transports are not implemented.
- The worker runs in each API process every 30 seconds. Outbox work uses atomic leases and SLA state changes use MongoDB transactions; use a replica set. A dedicated worker deployment and distributed scheduler/leader election are future operational improvements.
- Retries cover persistence of in-app inbox records, not external provider delivery. Exhausted records remain inspectable with status `failed`; operator replay tooling is not included.
- SLA checks are polling-based, so breach detection may lag the deadline by one worker interval plus processing time. This is escalation tracking, not a contractual SLA guarantee.
- No automated remediation, model rollback or incident closure is triggered by an SLA breach.

## Validation
The M22 integration suite covers policy configuration, notification delivery, recipient-owned read state, acknowledgement, SLA breach/escalation history and tenant isolation. GitHub Actions remains the source of truth for typecheck, lint, tests and build.
