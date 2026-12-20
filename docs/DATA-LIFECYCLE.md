# Personal workspace, portability and deletion

## Implemented local behavior

Tasks, habits, preferences, history and optional study tools remain in the existing local workspace. Its IDs, schema2, safe import preview, recovery/quarantine, conflict guards and normal JSON exports are preserved. The new account status links to those existing Data controls; it does not introduce a second export format or deletion button into the app.

Users can export a normal JSON backup without an account or subscription. Verify the file was saved. Normal backups include canonical data/preferences, while per-tab editor caches and AI conversations are separate; export a conversation independently when needed.

Local deletion still requires the exact DELETE phrase and confirmation, with its existing stale-workspace checks. It affects that browser location and this tab’s relevant caches, not downloaded backups, other profiles, a remote identity or a cloud account. There is no cloud account to delete in this release. The static host has no account export or deletion API. Reference services remain outside the public candidate.

## Proposed account workspace isolation

Use immutable internal account/workspace identifiers issued by the verified backend. Store settings, tasks, habit schedules/history, study/focus records, draft caches, pending mutations and device timer attribution under that binding. Display name and email are not authorization keys. Separate people using the same browser profile currently share the local workspace; no account isolation is claimed.

A future sign-in/switch must preserve local work before any binding/import. Show source/target and collection counts; support keeping anonymous work, copying reviewed work to a new workspace, or staging remote records for reviewed import. Use a transactional client store and separate namespaces; do not migrate live records destructively or clear legacy keys automatically. Freeze/flush dirty editors and active timer changes safely, and prevent old asynchronous/queued work from crossing into another account.

## Proposed account export

Authenticated export should cover all authorized workspaces/preferences/history in a documented portable format, retaining IDs and unknown valid fields. Reuse the existing backup validator/schema where appropriate, clearly label any account-level wrapper, and offer a compatible local copy. Exports must remain available subject to legitimate identity and authorization controls.

Large exports require an authenticated job, private storage, expiring authorized download, explicit completion/status and retry/recovery. Do not email private records automatically or log their contents. A download request is not proof the user saved it. Check another account cannot enumerate or download the job.

## Proposed account deletion state machine

1. Verify a current authenticated identity and recent reauthentication/MFA as appropriate. Present the affected workspaces, sessions, pending work, and objects; offer export first.
2. Require explicit confirmation and a review token/revision so a changed account is not deleted from an old preview. Return a job state, not a premature “all data erased” claim.
3. Revoke sessions and block new writes; stop/segregate outboxes on devices. Preserve deletion tombstones long enough to prevent offline resurrection under a documented policy.
4. Delete/purge productive data, object exports, service caches, identity mappings/provider account and queued jobs through idempotent durable jobs. Retry partial failures and show accurate progress/recovery. Account shutdown does not happen merely because one workspace snapshot is null.
5. Document backup retention, eventual expiry and any legal retention duties accurately.
6. Notify through verified delivery where appropriate without leaking records; provide a way to report stuck deletion/export. Do not claim immediate forensic erasure of browser files or retained backups.

None of this account-wide job/provider flow is implemented. The executable reference only tests owner-scoped workspace export and revision-checked deletion/tombstone semantics under synthetic adapters. It does not delete an identity-provider account, establish a legal retention policy.

## Leaving FocusFlow

Local features and exports remain accessible today without signing up or paying. Keep the standalone HTML and verified JSON backups if changing tools. Local features and exports remain free. If cloud service is paused/cancelled, preserve a clearly documented read/export path and explain any limits on new cloud writes without silently removing local data.
