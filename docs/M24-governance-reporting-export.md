# M24 — Governance reporting and export

## Capabilities
- Organization-scoped governance evidence export in JSON and CSV.
- Optional model filter and bounded reporting period (default: last 90 days; maximum: 366 days).
- JSON evidence manifest covering model inventory, model versions, audit events, evaluation evidence, risk assessments, security reviews, release decisions, artifact metadata, monitoring observations, incidents and incident history.
- CSV provides a chronological governance activity view for audit events, evaluations, risk and security reviews, release decisions, artifacts, monitoring observations and incidents.
- SHA-256 integrity digest: JSON hashes the canonical UTF-8 `JSON.stringify` manifest before the integrity block; CSV hashes the exact returned CSV bytes. Both include the digest in `X-Report-SHA256`.
- Formula-injection mitigation for CSV cells beginning with spreadsheet formula operators.
- Exports require organization membership and `audit:read`; organization scope is derived from the authenticated membership, never from body-supplied tenant identifiers.
- Each collection is capped at 1,000 records. JSON manifest identifies any collection that reached the cap in `truncatedCollections`; reduce the reporting window or filter by model to obtain a narrower export.

## API
`GET /api/v1/organizations/:organizationId/reports/governance-export?format=json|csv&from=<ISO-8601>&to=<ISO-8601>&modelId=<ObjectId>`

Examples:
- JSON: `GET /api/v1/organizations/:organizationId/reports/governance-export`
- CSV: `GET /api/v1/organizations/:organizationId/reports/governance-export?format=csv`
- Model-specific: `GET /api/v1/organizations/:organizationId/reports/governance-export?modelId=<id>&from=2026-01-01&to=2026-12-31`

## Integrity and limitations
The digest detects accidental changes to an exported payload; it is not a digital signature, trusted timestamp, independent attestation or proof that the underlying records are correct. The export contains evidence and metadata already recorded in ModelGuard; it does not generate regulatory certifications, claim compliance, or independently validate model behavior. Stored object contents are not downloaded; only artifact metadata and SHA-256 references are included. Large exports are capped per collection and report truncation explicitly.

## Validation
Integration tests cover tenant isolation, JSON digest verification, CSV digest verification, spreadsheet formula injection, invalid date ranges and non-member access.
