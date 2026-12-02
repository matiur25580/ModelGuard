# ModelGuard Milestones 6–7 — Security Review and Release Governance

## Milestone 6: Independent security & privacy review

### Delivered
- Security review is bound to an organization-owned model, exact model version and evaluation evidence record.
- Review domains: privacy, access control, data protection, dependency security, adversarial resilience, logging/retention and third-party risk.
- Structured findings carry identifier, title, severity, status, rationale and optional opaque evidence reference.
- Reviewer outcome is approved, mitigation required or rejected. Approved reviews cannot contain open findings.
- Security reviews are immutable, tenant-scoped and included in the model audit stream.
- Model owner and evaluation submitter cannot review their own model/evaluation.

### API
- POST /api/v1/organizations/:organizationId/models/:modelId/security-reviews
- GET /api/v1/organizations/:organizationId/models/:modelId/security-reviews

### Authorization
- Requires security:review for writes and models:read for reads.
- Authenticated organization membership, server-derived tenant ID and model/evaluation/version relationship checks apply.
- Reviewer identity is derived from the authenticated user, not request input.

## Milestone 7: Deterministic release readiness gate

### Delivered
- A release decision is bound to a model version, its evaluation evidence, a matching security review and all risk assessments for that evaluation.
- Server-derived checks require: model not archived; approved security review with zero open findings; at least one risk assessment; all risk assessments accepted and in low/moderate bands.
- Decision is computed server-side as approved only when every check passes; otherwise rejected.
- The approver must be independent from the model owner, evaluation submitter, security reviewer and every risk reviewer.
- Immutable decision snapshot includes every check, rationale, actor, timestamp and referenced record IDs.
- Release decisions append an audit event and support tenant-scoped paginated history.

### API
- POST /api/v1/organizations/:organizationId/models/:modelId/release-decisions
- GET /api/v1/organizations/:organizationId/models/:modelId/release-decisions

### Authorization
- Requires release:approve for decision creation and models:read for history.
- Approver identity is derived from the authenticated user.
- Organization, model, evaluation, version, security review and risk records are cross-checked server-side.

## Boundaries and operational safety
- Findings, security outcomes and evidence references are reviewer-entered; no scanner, penetration test, SAST/DAST, privacy impact analysis, external evidence validation or remediation workflow is provided.
- Risk scores remain the documented deterministic rubric, not a validated risk methodology.
- A release approval is a governance record only. It does not deploy, activate, publish, change model status, or establish regulatory compliance.
- No model execution, production monitoring, drift detection, rollback or infrastructure integration is included.
- Treat all assessments as structured evidence with human review. Complete technical security testing and organizational/legal review before operational use.
