# Proposed cloud sync protocol and executable reference

Cloud sync is **not active** in V5.9. There is no client outbox, automatic upload, sync interval, cloud database or background worker. Existing local save/backup/recovery behavior remains authoritative. The Settings status says local mode; it never displays a fake last-synced time.

## Reference scope

`foundation/workspace-contract.mjs` implements algorithms behind mandatory injected adapters: authenticate(request), repository.transaction(ownerId, operation), and validateSnapshot(snapshot). The test identity mapper and in-memory transaction repository are synthetic fixtures only. The service is never mounted by backend/server.mjs, and that server rejects actual sync routes with503.

The reference’s validator hook must become the canonical server-side FocusFlow record/graph/schema validator before production. The test validator checks a deliberately small synthetic shape; it is not a substitute for the existing app’s full backup validation. The reference has a1MiB snapshot limit and1000-receipt stop limit for bounded tests. These do not limit the current local app and are not a production quota/retention design.

## Proposed request boundary

Every operation derives owner_id from a verified server session. Requests identify an authorized workspace, never a trusted client owner ID. The reference rejects unsupported owner selectors. Durable implementations must use the owner/workspace composite key in every query, transaction, receipt and export, with reviewed RLS as defense in depth.

A push carries workspaceId, baseRevision, mutationId and a validated snapshot/projection. Local schema2 and the sync protocol version are distinct. Stage incoming data and validate before changing an active local workspace. Preserve IDs/custom fields and dates; do not fabricate timestamps or rewrite a habit day as a server UTC day.

The actual cloud projection is still a design/validation task. Include only approved canonical tasks, habit schedules/history, recorded focus/study, subjects and selected preferences. Exclude session/refresh tokens, local timer ownership/leases, transient reminder receipts, backup request metadata, per-tab drafts/conversations and unrelated browser storage. Handle a running timer as device-local ownership, not a remotely resumed live countdown. Sharing AI data remains a separate per-request permission.

## Atomic writes and retries

Inside one tenant-scoped durable transaction:

1. Authenticate/authorize and validate bounds, schema, graph and request envelope.
2. Load the owner/workspace. A deleted tombstone blocks writes and resurrection.
3. If that mutation ID has a matching canonical request digest, return its original acknowledgement. A different request with the same ID is an error.
4. Compare baseRevision with the server head. On mismatch, return a conflict without changing records.
5. Commit the new revision, validated data and receipt atomically. Do not acknowledge before durability.

Canonical key ordering makes equivalent JSON retry hashes stable. A duplicate receipt acknowledges the **original mutation**, not necessarily the latest server head; clients must reconcile later revisions separately. Failed storage transactions return a redacted unavailable result, retain old data and permit retry of the same mutation. Never silently drop receipt history or acknowledge an unsaved request. The reference stops at capacity/revision bounds rather than evicting safety history.

Production needs a durable per-owner device outbox written atomically with local edits, crash recovery and an idempotency retention/compaction policy with a defined replay window. None is deployed here. Proposed retry behavior: bounded exponential backoff with jitter for transient network/5xx, respect Retry-After for429, pause for401/403, stop automatic retries for409 conflicts or410 deleted workspaces, and make recovery/export available. Never rebind queued records after account switching.

## Offline and conflict decisions

reconcileDecision is a pure function returning a proposal; it never reads/writes storage, sends a request, queues work, merges content or applies a remote snapshot.

| Situation | Reference decision |
| --- | --- |
| Offline | Preserve local work; offline decision only. |
| First upload to missing remote | Require explicit approval; never silently attach anonymous local data. |
| Wrong account/workspace | Reject. |
| Remote deletion/missing known head | Block and preserve the local copy for review/export. |
| Server revision regressed or same revision has different content | Block; do not trust inconsistent remote history. |
| Equal local/remote content | No-op acknowledgement proposal. |
| Only remote changed, no unsaved editor draft | Pull proposal; actual integration must stage/validate/apply safely. |
| Only local changed | Push proposal with current expected revision. |
| Both changed or a draft would be lost | Explicit conflict, preserving both sides. No automatic last-write-wins. |

The future conflict UI must show base/local/remote differences, preserve both copies, validate the merged task dependency graph/habit/study rules, and submit an explicit new CAS mutation. Never use client clock timestamps to choose a winner. Current local guarded undo remains intact; future remote undo must be another reviewed revisioned mutation.

## Deletion and portability

The reference can export an owner-scoped workspace and delete its snapshot under recent authenticated-session proof, explicit confirmation and a revision precondition. It retains a tombstone and digest/result receipts to prevent stale offline resurrection. Exports are detached copies; other owners are inaccessible under the injected contract.

Its format `focusflow-sync-reference-1` is **not** the app’s normal backup format and must not be presented as an importable FocusFlow backup. Real account-wide export/deletion, identity/session revocation, billing, objects, backups/retention and client cache handling are separate unimplemented workflows described in DATA-LIFECYCLE.md. A workspace tombstone is not proof an account has been erased.

## Required integration evidence

Before mounting any cloud route: real identity verification/CSRF, canonical validation, durable database transactions/rollback/receipt recovery, RLS with separate roles, concurrent devices, partition/clock changes, offline queue crash/retry, account switch/logout, tombstone propagation, large histories, migration/restore, export/deletion jobs and privacy-safe error/log handling. Reference tests alone cannot satisfy this gate.
