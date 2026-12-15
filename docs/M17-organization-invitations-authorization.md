# M17 — Organization invitations and granular authorization

## Delivered scope
- Tenant-bound invitations for normalized email addresses and existing organization roles.
- SHA-256-only token storage; raw 256-bit tokens are returned once from create/resend.
- Seven-day expiry, one-time acceptance, invited-account email matching, and transactional invitation consumption plus membership creation.
- Paginated invitation listing; resend rotates the token and expiry; revoke preserves lifecycle state.
- Member role updates with owner/platform-administrator safeguards and protection against self-role changes.
- Existing centralized role-permission matrix and server-derived organization membership guard organization-scoped operations.

## API
- POST /api/v1/organizations/:organizationId/invitations
- GET /api/v1/organizations/:organizationId/invitations?page=1&limit=25
- POST /api/v1/organizations/invitations/accept with { token }
- POST /api/v1/organizations/:organizationId/invitations/:invitationId/resend
- DELETE /api/v1/organizations/:organizationId/invitations/:invitationId
- PATCH /api/v1/organizations/:organizationId/members/:membershipId/role with { role }

## Delivery boundary
No email provider or background delivery job is configured. Create/resend returns the raw token once with delivery=manual; operators must deliver it through an approved channel. Never log or persist raw tokens. Expired records remain for lifecycle traceability and are rejected during acceptance; retention cleanup remains an operational policy.

## Authorization safeguards
- Organization membership is derived from the authenticated user, not a client-supplied user ID.
- Owner and platform-administrator assignment requires an owner.
- Self-role changes and owner role mutation are blocked until a dedicated ownership-transfer workflow exists.
- Acceptance transactionally couples invitation consumption with membership creation.
- Invitation records are tenant-scoped and token digests are excluded from default query selection.

## Validation
Run npm run typecheck, npm test and npm run build from the repository root, then inspect pull-request and post-merge CI. This milestone does not claim email delivery, SSO, SCIM, custom permission authoring or ownership transfer.
