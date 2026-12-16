# M22 — Incident notifications and SLA escalation

## Delivered
- Tenant/model-scoped incident notification and acknowledgement-SLA policies.
- Severity-specific acknowledgement targets (minutes), escalation interval, maximum escalation levels, and role-based notification/escalation recipients.
- Every newly created manual incident and M21 monitoring-alert incident receives an SLA record and a durable notification outbox entry in the same MongoDB transaction. The default acknowledgement targets are low 240m, moderate 120m, high 60m and critical 15m when no policy is configured.
- Acknowledging an incident through the existing `open -> investigating` transition records the acknowledging member and append-only SLA history; it also stops further escalation.
- A background worker runs every 30 seconds in each API process. It detects missed acknowledgement deadlines, records breach/escalation history and queues tenant-scoped in-app notifications.
- The durable outbox delivers notifications into each recipient's in-app inbox. Delivery attempts use leases, idempotent inbox upserts, exponential retry and a five-attempt terminal failure limit.
- Users can list their own tenant notifications, filter unread items, and mark only their own notifications as read. SLA state and append-only event history are readable only inside the owning organization/model.

## API
- GET /api/v1/organizations/:organizationId/models/:modelId/incident-notification-policy
- PUT /api/v1/organizations/:organizationId/models/:modelId/incident-notification-policy
- GET /api/v1/organizations/:organizationId/incident-notifications?page=1&limit=25&unreadOnly=true
- PATCH /api/v1/organizations/:organizationId/incident-notifications/:notificationId/read
- GET /api/v1/organizations/:organizationId/models/:modelId/incidents/:incidentId/sla

Policy example:
```json
{
  "enabled": true,
  "acknowledgementMinutes": { "low": 240, "moderate": 120, "high": 60, "critical": 15 },
  "escalationIntervalMinutes": 60,
  "maxEscalationLevels": 3,
  "notificationRoles": ["owner", "platform_administrator", "model_owner"],
  "escalationRoles": ["owner", "platform_administrator", "model_owner"]
}
```

## Security and operational boundaries
- Every API is authenticated, requires active organization membership, and is scoped to the caller's tenant. Notification reads/updates additionally bind recipient to the authenticated user.
- Policies are scoped by organization and model; only members with incidents:manage can update them.
- Outbox payloads and notification inbox records are persisted transactionally; delivery uses unique deduplication keys and a unique outbox-to-inbox relationship to prevent duplicate inbox entries after worker retries.
- The worker is safe to run in multiple API instances: outbox work is leased and SLA state changes occur in MongoDB transactions. Configure a MongoDB replica set for transaction support.
- Notifications in this milestone are in-app inbox messages only. SMTP/email, SMS, Slack, Teams, external webhook transports, user-configurable quiet hours and delivery-provider credentials are not implemented.
- SLA processing is polling-based (30-second worker interval); timing is bounded by the worker interval and deployment availability. This is operational escalation tracking, not a contractual SLA guarantee.
- The worker logs a generic retryable cycle failure; no sensitive notification content is written to logs.

## Validation
The M22 integration suite covers policy validation, incident notification delivery, recipient-owned read state, incident acknowledgement, SLA breach and escalation history, audit events and tenant isolation. The repository CI remains the authoritative validation for typecheck, lint, tests and build.
