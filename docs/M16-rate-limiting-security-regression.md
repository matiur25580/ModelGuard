# M16 — Rate limiting and security regression controls

## Rate-limit policy

The API applies an in-process IP-based baseline limiter to versioned API routes:
- General API: 300 requests per 15 minutes.
- Authentication router: 15 requests per 15 minutes.
- Login: an additional 10 requests per 15 minutes.
- Registration: an additional 10 requests per hour.

Health checks and CORS preflight requests are excluded from the general API limiter. Authentication endpoints remain covered by the authentication limiter. Responses use standard RateLimit headers, omit legacy X-RateLimit headers, return HTTP 429 with the stable `RATE_LIMIT_EXCEEDED` error code, and provide Retry-After.

The login and registration limits are intentionally stricter than the router-wide baseline. The login limiter counts all attempts, not only failures, to avoid depending on response outcomes for brute-force protection.

## Proxy and deployment requirements

`TRUST_PROXY_HOPS` defaults to `0`. Set it to the exact number of trusted reverse-proxy hops in front of the API (for example, `1` for one known ingress proxy). Do not use an unrestricted `true` setting. The proxy must overwrite incoming forwarding headers, and the application must not be directly reachable around that proxy.

The default express-rate-limit memory store is process-local. It is suitable only as a single-process baseline; it does not coordinate counters across replicas or survive restarts. Multi-instance production deployments must configure a shared, atomic store (for example Redis) before relying on limits for abuse prevention. Until that adapter is implemented and operationally verified, do not describe these limits as globally enforced across a cluster.

## Regression coverage

The suite checks limiter exhaustion, stable 429 payloads, standard headers, Retry-After and preflight handling. Existing integration tests continue to exercise authentication requirements, trusted-origin enforcement, refresh-token rotation/reuse revocation, organization membership, permission checks, separation of duties and cross-tenant denial. App-level tests also verify security headers and rate-limit response headers.

Tests use an isolated low-limit limiter instance; they do not consume production-configured counters.

## Operational notes

Tune thresholds against observed traffic and legitimate automation. Consider separate policies for public clients, trusted integrations and administrative operations in a later milestone. Add metrics/alerting for sustained 429 responses and use a shared store before horizontal scaling.
