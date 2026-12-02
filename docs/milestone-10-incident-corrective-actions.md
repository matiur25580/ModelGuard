# Milestone 10 — Incident Corrective Actions & Independent Verification

## Purpose
Turn incident follow-up into a controlled, auditable remediation workflow without claiming automated remediation or model rollback.

## Corrective action record
Each action is linked to one incident, model and tenant and captures:
- title, bounded description and priority;
- active organization member assignee resolved by account email;
- due date and creator;
- completion summary and optional evidence-reference metadata;
- status and independent verification metadata.

The action's identity, scope, title, description, priority, assignee, due date and creator are immutable after creation.

## Lifecycle
`planned → in_progress → submitted_for_verification → verified`

- Planned actions may be cancelled.
- The assigned action owner alone may start and submit work for verification.
- Submission requires a completion summary of at least 20 characters; an evidence reference may be supplied as metadata.
- An independent organization member must verify or request rework.
- The assignee and original incident reporter cannot verify or request rework.
- Rework follows `rework_required → in_progress → submitted_for_verification`.
- Verified and cancelled are terminal states.
- Closed incidents cannot receive new corrective actions.

## Audit and tenant boundaries
- All reads and writes are organization/model/incident scoped using authenticated membership.
- Assignees must be active users with active membership in the same organization.
- Conditional status updates prevent stale concurrent transitions.
- Corrective action events are append-only and actor-attributed.
- Model audit events record action creation and status transitions.
- The API returns bounded, paginated action lists and a per-action event history.

## Explicit boundaries
Evidence references are metadata only; no file upload, dereference or download is provided. The workflow does not execute code, deploy models, roll back releases, modify model versions or certify compliance. Completion and verification are human-entered governance records.

## Validation
MongoDB integration tests cover tenant isolation, active member assignment, assignee-only execution, required completion summary, separation of duties, rework, independent verification, terminal-state enforcement, immutable event history and audit records.
