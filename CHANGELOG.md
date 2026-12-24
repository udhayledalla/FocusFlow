# V5.20

- The dashboard shows tasks, habit check-ins and focus minutes against today's goals. Habit rows include a seven-day strip and a weekly count.
- The task editor labels start time explicitly. The event editor previews the recurrence and explains when editing just one date.
- Timer controls distinguish a paused block from a new one. Session history totals follow the current filter.
- The hosted Assistant offers local rules only. A study block includes timed steps. Goal breakdowns work independently of time fields.
- Kept backup schema 2 and format 1. To reproduce the upgrade test, build the v5.19 tag separately, then run `FOCUSFLOW_BASELINE_BATCH=26 node tests/upgrade-from-19.cjs /path/to/focusflow_v5_19.html` after the V5.20 build.

# Portfolio release

- Added a project page and interactive screenshot gallery with fictional coursework.
- Added a local-only demo at `/app/`. The live provider controls are disabled for the demo. Private builds retain the optional proxy.
- Added a repeatable static build, a local server with hosting headers, CI checks and an optional deployment test.
- Retained version 5.19, schema 2 and backup format 1. The original standalone app still builds byte for byte.

# FocusFlow V5.19 · Batch 26

- Shipped a free local assistant for day plans, priorities, overdue items, goals, study, focus, routines, progress and conflict-aware time windows. Optional local-record use starts off in each tab. Outputs are read-only.
- Task schedule previews now reserve time for timed calendar occurrences and edited exceptions. Applying a preview checks the saved event list again. Priority ordering reads the Top 3 list once per plan.
- Live AI distinguishes unavailable endpoints, missing server configuration, inaccessible models and a validated reply in the active tab. Retry opens a fresh preview. Sharing changes invalidate reviewed requests. The server treats approved record context as user input.
- The assistant now uses a named conversation log, responsive local guidance form and clearer cost information. Updated landing and help content. Kept schema 2, backup format 1 and the five-file static publishing surface.

# FocusFlow V5.18 · Batch 25

- Added a free, script-free feature overview at `production/welcome.html`. The existing app remains at the root URL. The landing page uses system fonts, the device color preference and no external assets.
- Improved the dashboard introduction and added an optional three-step guide. The setup mode selector now exposes its contextual description to assistive technology. Sample-plan text explains the exact records, confirmation and removal.
- Clarified empty calendar agendas, habit setup, exam filters and focus history. Existing task, habit, timer, study and storage behavior stays in place.
- Added a local installation guide, welcome-page accessibility and navigation tests, and an upgrade/rollback check using the exact V5.17 build. The publishing allowlist now covers the welcome page.
- Fixed the optional local server returning HTTP 503 when opening the app after the release filename changed.
- Workspace schema 2 and backup format 1 are unchanged.

# FocusFlow V5.17 · Batch 24

- Month previews reserve room for tasks, events and assignment due markers when their types share a date. Compact type marks and an item count open Day view on small screens. An overflow action does the same on wider screens and transfers keyboard focus to the day header.
- Week and Day keep Events and Any time in one sticky section. Both rows remain visible when the time grid scrolls. Event chips show a distinct outline mark and a full accessible title.
- The calendar date field and selected-date text wrap without overlap at tablet widths.
- Kept schema 2, normal backup format 1, calendar recurrence and exception semantics, and existing task, habit and timer records. Added release-pair coverage using the exact V5.16 standalone.
- Rebuilt the standalone and production bundle. Added synthetic calendar visibility and launch-path evidence, and updated the device and rollback guides.

# FocusFlow V5.16 · Batch 23

- Reorganized the daily briefing around ordered priorities and separate task, habit and focus numbers. Added a direct planning action to an empty timeline, visible customization counts, and progress in the optional setup wizard.
- Added title-only Inbox capture through the existing task validation path. Bulk tagging uses the existing atomic task mutation and caps. Added selection clearing, active filter counts, repeat previews, and prerequisite progress.
- Made earlier habit history reachable from the check-in calendar. Added a selected-day outline, legend, neutral history insight, clearer recovery instructions, and scoped Weekly and Monthly report progress.
- Labelled the calendar date jump visibly and identified the selected and current dates. Included saved timed events in available study time. Opened the task editor with a duration that fits the chosen free slot. Added previous, current and next controls to study reports.
- Added standard timer preset values as a draft action. Added Settings shortcuts for working hours and Student tools. Clarified backup and restore instructions, and added troubleshooting for local data and browser behavior.
- Preserved the charcoal and warm amber system, existing features, workspace schema 2, and format-1 backups. Updated the editable source, reproducible standalone, production files and same-version evidence.

## FocusFlow V5.15 · Batch 22

- Require a complete storage read before migration, restore confirmation or deletion, and keep reading other available collections when one value is unreadable.
- Label incomplete recovery downloads and stop ordinary import from applying them. Retry a temporary startup storage failure from Settings. Keep backup format 1 and workspace schema 2 for complete exports.
- Report a failed backup restore in the backup status and a storage failure in the open setup wizard while retaining entered choices.
- Allow desktop reminder receipt opening to retry after IndexedDB is temporarily denied. Preserve at-most-once attempt receipts. Open calendar reminders in the dated event editor and clarify the reminder settings.
- Quarantine malformed revision topics while retaining readable neighbors and preserving original storage bytes.
- Refresh monthly reflection search after another tab's edit, avoid reading unrelated stored values when indexing reflections, and normalize searchable details once per index build.
- Index tasks by ID while checking a prerequisite chain. Show the true status of the saved prerequisite when it falls outside the editor's first 500 choices.
- Rebuild the standalone and production bundle with the V5.15 labels and matching CSP. Add reproducible hardening tests and exact V5.14 upgrade and rollback checks.

## FocusFlow V5.14 · Batch 21

- Kept the Batch 20 application behavior, workspace schema 2 and charcoal and amber design. Updated the release identifiers, the stale Settings version badge and About status for the release candidate.
- Reconciled the user, privacy, CSP and deployment guides with the shipped controls and limitations. Documented standalone calendar event reminders, IndexedDB notification receipts and plaintext backup recovery.
- Added the operator-owned Netlify preflight, same-origin rollback drill, manual feedback and support workflow, pilot onboarding and consent checklist, and manual Safari, Android, iOS, keyboard and screen-reader procedures.
- Strengthened production verification. It checks every public path, every shipped header and CSP directive, the script hash, and the exact Netlify configuration. The packaging suite rejects unauthorized routes and altered security headers and checks two independent builds.
- Verified release endpoints and 404 recovery over loopback HTTP. Chromium and Linux WebKit exercised the user guide's controls on 11 screens, plus onboarding, backup restoration and optional report export.
- Tested upgrade and rollback against the original Batch 20 standalone. Retried Firefox with Playwright headless and virtual display, GeckoDriver and Firefox ESR. Browser startup failures prevented Firefox workflow execution.
