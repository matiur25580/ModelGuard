# Identity and tenant access API

Base path: /api/v1. Authenticated routes require Authorization: Bearer access-token. Refresh credentials are HttpOnly cookies scoped to /api/v1/auth and are never exposed to JavaScript.

## Authentication
- POST /auth/register — name, email, password (12–128 characters).
- POST /auth/login — email and password.
- POST /auth/refresh — rotate refresh cookie; configured trusted Origin required.
- POST /auth/logout — revoke current refresh session and clear cookie.
- POST /auth/logout-all — revoke all refresh sessions for authenticated user.
- GET /auth/me — profile and active organization memberships.

## Organizations
- POST /organizations — name and slug; creator becomes owner.
- GET /organizations — organizations where caller has active membership.
- GET /organizations/:organizationId — organization metadata.
- GET /organizations/:organizationId/members — member list.
- POST /organizations/:organizationId/members — add an existing active account by email and role.
- PATCH /organizations/:organizationId/members/:membershipId/suspend — suspend non-owner membership.

## Security boundaries
Roles: owner, platform_administrator, model_owner, ml_engineer, risk_reviewer, security_reviewer, approver, auditor. Organization membership is resolved from the verified user and URL organization ID; request-body user IDs and roles are never trusted as actor context. Inaccessible organizations return a non-disclosing 404.

Passwords use bcrypt. Access JWTs use HS256 with issuer, audience, subject and expiry validation. Refresh tokens are random opaque values; only SHA-256 digests are stored. Rotation is atomic and replay revokes the token family. Cookies are HttpOnly, Secure in production and SameSite-configured. Cookie-authenticated refresh/logout routes require the configured exact Origin. Authentication endpoints are rate-limited. Production requires a high-entropy JWT secret.

ModelGrant and separation-of-duties guards are foundations for a later model-registry milestone, not live model authorization endpoints. Model authors must not review/approve their own risk, security or release decisions. Invitations, owner transfer, SSO, MFA and compliance certification are not implemented.
