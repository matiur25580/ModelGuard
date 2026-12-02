# Milestone 10 — Incident Corrective Actions & Independent Verification

## Purpose

Turn incident records into an accountable, auditable remediation workflow. Corrective actions are linked to a tenant-scoped model incident and must be assigned, completed and independently verified by authorized organization members.

## Data model

- `IncidentCorrectiveAction` stores organization, model, incident, immutable title/description/priority/assignee/due date/creator, lifecycle status, completion summary, evidence reference and verification metadata.
- `IncidentCorrectiveActionEvent` stores append-only actor-attributed lifecycle events with prior/next status and timestamp.
- Compound indexes support organization/model/incident/status/due-date lists, assignee work queues and chronological event history.
- Model audit events record creation and every status transition.

## Workflow

`planned → in_progress → submitted_for_verification → verified`

A verifier may instead request `rework_required`, after which the assigned owner resumes work and submits again. `cancelled` and `verified` are terminal.

- Only active organization members can be assigned.
- Only the assigned action owner can start or submit work.
- Submission requires a completion summary; evidence is recorded as a bounded reference string, not uploaded content.
- The assigned owner and incident reporter cannot verify or request rework.
- Verification and rework decisions require a substantive note.
- New actions cannot be added to closed incidents.
- Conditional status updates reject concurrent stale transitions.
- Every read and write is scoped by the authenticated organization membership; client-supplied organization identifiers are not trusted.

## API

Under `/api/v1/organizations/:organizationId/models/:modelId/incidents/:incidentId`:

- `POST /actions` — create and assign an action.
- `GET /actions` — paginated action register.
- `PATCH /actions/:actionId/status` — execute, submit, verify, request rework or cancel, subject to transition and separation-of-duties rules.
- `GET /actions/:actionId/events` — append-only action history.

## UI

The incident workspace includes a corrective-action register with assignment, due date, priority, work status, completion summary, evidence reference and independent verification/rework controls.

## Boundaries

This milestone is a human-managed governance record. It does not execute remediation, alter model artifacts, deploy or roll back models, perform file uploads, verify external evidence, detect incidents automatically, or provide regulatory/compliance certification. Production use still requires independent security review, operational controls, backup/restore, monitoring, secret management and deployment-specific hardening.
