# Backup, restore and deployment rollback

## Save a copy you can find

1. In the browser and workspace that currently show your records, open **Settings → Data & recovery** and choose **Export backup**. Wait for the browser to finish and check the JSON file in Downloads or Files. Give it a recognizable date and keep it somewhere private. The contents are readable plaintext.
2. Keep the old workspace and the original app files. The same website in a different browser, profile, hostname, port or local file path may start empty. Open the original location before deciding records were lost.
3. A normal backup includes canonical records and settings. Per-tab editor drafts, AI conversations and desktop notification attempt receipts have separate lifetimes. Export needed drafts or conversations separately through their own tools.

## Restore deliberately

Use a spare profile and synthetic data for practice. At the destination open **Settings → Data & recovery → Restore backup**. Choose a normal FocusFlow JSON export. Check its date and the previewed collection counts. Close other FocusFlow tabs. Take a destination backup first and keep the recovery copy requested by the restore. Confirm only when the source, destination and counts are correct.

Supplied collections replace their contents. A partial backup leaves omitted collections in place. Imported timers are paused. After reload verify a task, habit history, an event or study record where applicable, focus history and any important settings. Keep both backup files until the destination is verified. Batch 24 retains schema 2. The release-pair tests compare stored Batch 23 records after upgrade and restore exports in an isolated Batch 23 workspace.

For local rollback, close the candidate tabs, keep its current complete backup and open the original V5.16 workspace using its original browser profile and address. Restore only in a spare QA profile first if you need to bring candidate changes back. Compare the new and old workspaces before replacing any existing records.

## If storage or import fails

- Keep the page and source workspace open. Copy any unsaved text and use the available Export recovery copy control if the storage banner or Data & recovery offers one. The original stored bytes can be preserved even if a corrupt recovery file cannot be imported as-is.
- Check the original browser profile, file path or website origin first if data appears absent. Keep browser data intact. Free space outside the workspace and try one export or restore from a verified normal backup in a spare profile. Follow any reload warning for a stale tab.
- Treat local deletion as irreversible without a backup. The app requires the exact `DELETE` phrase and confirmation. Deletion affects this workspace and its relevant tab caches. Downloaded files and other profiles have separate lifetimes.

## Operator drill for an actual deployment

1. Before invitations, record the candidate deploy ID, static artifact hash, and a verified prior deploy ID with its hash at the exact final HTTPS origin. Preserve the corresponding dist directories. Confirm an operator can promote the prior deploy. Plan the first publication with a verified recovery deployment if there is no earlier one.
2. Use a temporary browser profile on that origin. Seed a few synthetic tasks, habits, calendar entries and focus records, then export a normal backup. Verify the candidate's routes and header checks in DEPLOYMENT.md.
3. In an authorized rehearsal, promote the prior verified deployment at the **same origin**. Confirm the digest and headers, reload the synthetic workspace, and check that data is still visible. Exercise backup restore independently in a spare profile. Promote the candidate again only after recording the result.
4. If a real defect is suspected, pause invitations and advise affected users to keep their workspace open and export backups. Preserve deploy IDs and sanitized evidence. Reproduce with synthetic records before deciding between a same-origin rollback and a corrective release.
5. Reverting site files does not revert origin-local records. Keep the current export and pre-change export. For a local downgrade, restore a compatible backup in a separate profile or isolated origin and check the contents before moving daily use. Escalate corrupt or newer-schema files without repeatedly overwriting existing records.

The operator handles deployment access, log retention and incident messages. FocusFlow provides local recovery tools and no remote record restoration service.
