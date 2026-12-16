# M25 — Production operations and recovery readiness

## Runtime health contracts

- `GET /api/v1/live` is a liveness probe. It reports whether the HTTP process can serve requests and deliberately does not depend on MongoDB.
- `GET /api/v1/ready` is a readiness probe. It returns HTTP 200 only while Mongoose reports an established MongoDB connection; otherwise it returns HTTP 503 and identifies MongoDB as disconnected. Route this probe through the deployment platform before sending traffic.
- `GET /api/v1/health` remains available for backward compatibility. It is a basic process-health response, not a dependency-readiness guarantee.
- Every HTTP response includes a server-generated `X-Request-Id`. Structured request logs include that ID, method, path (without query parameters), status and duration. Do not log authorization headers, cookies, request bodies, tokens, or database connection strings.

## Graceful termination

The API handles SIGTERM and SIGINT by stopping the recurring incident worker, closing the HTTP listener (allowing in-flight requests to finish), disconnecting Mongoose, and exiting. A bounded 10-second shutdown deadline prevents indefinite termination. Deployments should provide a termination grace period longer than this deadline and stop routing new traffic before sending the signal.

The recurring incident worker remains best-effort and retryable; it is not a durable job scheduler. Run only one active worker instance unless the deployment topology is explicitly designed for multiple workers. The database-backed outbox/SLA records are the durable source of pending work.

## MongoDB backup procedure

This repository does not provision a managed backup service or automatically create backups. Configure backups in the MongoDB hosting platform appropriate to the deployment and its contractual retention, encryption, residency and recovery-point requirements. For self-managed MongoDB, schedule encrypted, access-controlled backups using an approved operations runner and the deployment's replica-set-aware backup procedure.

Example logical backup (run in a protected operations environment; never commit the URI or dump):
```sh
: "${MONGODB_URI:?Set MONGODB_URI through the secret manager}"
BACKUP_DIR="modelguard-backup-$(date -u +%Y%m%dT%H%M%SZ)"
umask 077
mongodump --uri "$MONGODB_URI" --archive="$BACKUP_DIR.archive.gz" --gzip
sha256sum "$BACKUP_DIR.archive.gz" > "$BACKUP_DIR.archive.gz.sha256"
```

Move the archive and checksum to encrypted off-host storage with restricted access, retention locks where required, and monitoring for failed or overdue backup jobs. Protect the backup URI and encryption keys as secrets. A logical dump is not a substitute for point-in-time recovery; configure provider-supported continuous backups/oplog or snapshots when the required recovery point demands them.

## Restore and recovery drill

1. Declare the incident, assign an incident commander, record the target recovery point (RPO) and recovery time objective (RTO), and preserve relevant audit evidence.
2. Provision an isolated MongoDB restore target using a supported server version and compatible replica-set configuration. Do not restore over production as the first validation step.
3. Verify the archive checksum before restore:
   `sha256sum -c modelguard-backup-YYYYMMDDTHHMMSSZ.archive.gz.sha256`.
4. Restore into the isolated target using the protected target URI:
   `mongorestore --uri "$RESTORE_MONGODB_URI" --archive="modelguard-backup-YYYYMMDDTHHMMSSZ.archive.gz" --gzip`.
   Use `--drop` only when explicitly authorized for a disposable target; it deletes collections before restoring them.
5. Start the API against the isolated target, verify `/api/v1/live` and `/api/v1/ready`, then run authentication, tenant-isolation, governance-read and audit-integrity smoke tests.
6. Compare critical collection counts and representative records with the backup manifest/known control totals. Validate indexes, replica-set health, worker/outbox progress and application error rates.
7. Record actual restore duration, achieved recovery point, data gaps, operator approvals and follow-up actions. Do not declare recovery complete until application owners accept the validation.
8. For production cutover, use a separately approved change plan, a verified rollback path and a communication plan. Never point production traffic at an unvalidated restore target.

## Operational checklist

- [ ] Production secrets are supplied by a secret manager; JWT and MFA encryption keys are unique, strong, backed up securely and rotated under an approved procedure.
- [ ] TLS terminates only at trusted infrastructure; configure `TRUST_PROXY_HOPS` to the exact trusted proxy hop count.
- [ ] Readiness and liveness probes are configured separately.
- [ ] Alerts cover API availability, readiness failures, MongoDB connectivity/replica-set health, disk capacity, backup freshness/failure, restore-drill age, worker failures and outbox backlog.
- [ ] Backups are encrypted, off-host, access-controlled and retained according to policy.
- [ ] Restore drills are performed at an approved cadence and their measured RPO/RTO are recorded.
- [ ] Rate-limit state is shared across replicas before horizontally scaling the API.
- [ ] Incident worker replica count and deployment topology are explicitly controlled.
- [ ] Logs are centrally retained with access controls and no secrets or sensitive request payloads.
- [ ] Security, privacy, capacity and disaster-recovery reviews are completed before production approval.

## Scope and limitations

M25 adds application-level probes, request correlation, graceful process shutdown and documented recovery procedures. It does not deploy infrastructure, create or verify real backups, configure provider snapshots/PITR, guarantee RPO/RTO, add a distributed scheduler, or certify production readiness. Operators must configure and test these controls in the actual hosting environment.
