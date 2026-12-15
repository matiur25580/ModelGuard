# M15 — MFA and session security

## Scope
- Add optional TOTP-based multi-factor authentication with encrypted pending/active secrets.
- Require a short-lived, purpose-bound challenge after password verification for MFA-enabled accounts.
- Support one-time recovery codes; persist only SHA-256 digests and consume each code atomically.
- Require password reauthentication to enroll or disable MFA.
- Add authenticated active-session inventory and per-session revocation.
- Preserve refresh-token rotation, reuse detection, HttpOnly cookies, trusted-origin checks, and tenant authorization.

## Security behavior
- TOTP secrets use AES-256-GCM. Production deployments must configure `MFA_ENCRYPTION_KEY` as 64 hexadecimal characters (32 random bytes), separate from `JWT_SECRET`.
- Enrollment secrets expire after ten minutes and MFA is enabled only after a valid authenticator code is confirmed.
- MFA login challenges expire after five minutes and cannot be used as API access tokens.
- Ten recovery codes are displayed once after enrollment; only their SHA-256 digests are stored. A recovery code is consumed atomically and can be used once.
- Session revocation invalidates its refresh token. Already-issued access tokens remain valid until their short expiry (default 15 minutes); logout-all revokes every refresh session.
- The session inventory exposes user-agent, IP metadata, creation/expiry time and current-session indication. IP metadata should be protected as personal data under the deployment's retention policy.

## API
- `POST /api/v1/auth/login`: returns a short-lived MFA challenge when the account has MFA enabled.
- `POST /api/v1/auth/login/mfa`: completes sign-in with TOTP or a recovery code.
- `GET /api/v1/auth/mfa/status`, `POST /api/v1/auth/mfa/setup`, `POST /api/v1/auth/mfa/enable`, `POST /api/v1/auth/mfa/disable`.
- `GET /api/v1/auth/sessions`, `DELETE /api/v1/auth/sessions/:sessionId`.

## Operational notes
- Configure a dedicated random MFA encryption key in every environment and back it up securely. Losing it prevents decryption of enrolled TOTP secrets.
- Do not log enrollment secrets, TOTP codes, recovery codes, refresh tokens or challenge tokens.
- MFA is opt-in in this milestone; organization-wide enforcement policy and SSO/WebAuthn are future work.
