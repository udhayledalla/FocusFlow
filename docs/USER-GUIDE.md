New to FocusFlow? [Open the getting-started guide](GETTING-STARTED.md) for local launch, your first task, optional examples and a first backup.

# Using FocusFlow V5.20

## Find a screen

| Screen | Where to start |
|---|---|
| Dashboard | Use the daily focus card and Quick add. Open the dashboard layout settings to choose which cards to show. |
| Tasks | Use the Inbox, Today, Upcoming, Overdue and Completed views. Open Links on a task or expand Linked tasks. |
| Habits | Check today's habits or use All habits, then choose Archived in Status when needed. |
| Planner (calendar) | Select a day, choose Month, Week or Day, and use Add event for a standalone event. |
| Pomodoro | Choose Focus, Short Break or Long Break. Start, pause, reset or expand the timer. |
| Focus | Use the focus calendar and recorded session history to review prior work. |
| Progress | Compare periods or read the habit report. Reports use saved, recorded activity. |
| Study | Enable Student workspace mode to open subjects, exams, revision and study planning. |
| Settings | Find Data & recovery, reminders, setup, workspace mode, and Beta feedback and privacy. |
| Assistant (FocusFlow AI in private builds) | Local summaries remain available. Live replies require a separately configured private service. |
| About | From Settings expand About FocusFlow and choose Open About FocusFlow, or use Help → About and privacy. |

## Task links, calendar events and the habit archive

**Connect tasks.** In Tasks, choose Links beside a task. Type part of another task’s title, select a match and choose Add prerequisite or Add related task. Save links when finished. Every prerequisite must be complete before you finish the task. Related tasks are reference links. Under Linked tasks, search either end of a link or filter by Blocked, Ready or Completed. To delete a referenced task, first remove the incoming links from the tasks that use it.

**Schedule an event.** In Planner, select a date and choose Add event in the Events panel. Enter a title, leave All day checked or enter the start time and minutes. Choose a repeat pattern and an optional last date. Monthly series use the last day of shorter months. The event type is labelled in the month grid, the week/day Events row and the dashboard timeline. Filter the selected day’s events by title or use global search.

**Change one date.** Select a recurring event on the date you want to change. Choose This occurrence to change its title or time, or Skip this occurrence to omit that date. Choose Entire event to edit the series. Existing occurrence edits and skips are retained. To move just one occurrence to another date, skip the original date and create an event on the new date.

**Use reminders.** Set the event’s reminder lead in minutes. Zero means at the scheduled start. Enable reminders and events in Settings. All-day reminders use your configured all-day time. FocusFlow checks local time while open. Device sleep, permission denial and browser support affect desktop alerts. The in-app list remains available.

**Archive a habit.** Open its detail panel and choose Archive habit. It leaves the active checklist. In Habits, filter Status to Archived, open the habit and choose Restore habit. Both actions retain earlier check-ins, skips and journal entries. Archived intervals are excluded from scheduled days. Restoring on the same local date cancels that day’s archive interval.

## Task, project and revision tools

**Repeat a task.** In the new task editor, open the advanced options. Choose Every N days and enter 1–365, or choose monthly and select a starting date. A January 31 series falls on February’s last day and returns to March 31. Skip an occurrence to preserve the series.

**Change several tasks.** Filter the Tasks list first, choose Select tasks, then check individual rows or choose Select displayed. Choose an action and Apply to selection. Bulk completion requires all open prerequisites to be completed or included in the selection. Finish any open subtasks first. Bulk deletion asks for confirmation. Export a backup if you may need to restore that batch later.

**Keep a view.** Set the tab, sort, filters and subject you need. Open Saved views, give the combination a unique name and save it. Use Open view to return to it. Up to 30 named task views fit in a workspace.

**Track a project.** Tag related tasks with the same name, such as `project:biology`. Open Projects in Tasks to see how many are complete and select the name to work on its filtered list.

**Plan a revision.** In Study, add a revision topic and log the date and confidence of a review. A new topic is ready to review. Strong ratings can advance the spacing through 1, 3, 7, 14 and 30 days. A low rating resets it to one day. The latest rating on a local day is used once. You decide when to study. The suggestion creates no tasks or reminders by itself.

**Plan today.** Enable Student tools to see Plan a study session in Quick access. Give the block a subject and time. Scheduled exams and study blocks appear by type in the daily timeline.

## Feedback and privacy

The existing welcome cards now open the real task/habit/focus tools directly. Optional feedback category and rating are in the existing report form. Settings → Beta feedback and privacy explains optional current-tab navigation counting: off by default, memory-only, no contents/IDs, refresh clears it, nothing is uploaded. Sharing a count snapshot requires a separate checkbox in the exact report preview. See [Privacy](PRIVACY-SECURITY.md) for limits. A stale feedback form keeps typed text and refuses to knowingly overwrite a newer second-tab draft.

For recovery steps read ROLLBACK-RECOVERY.md. No account, sync, live public AI or automatic submission is configured.

## Accounts and cloud status

Settings → Accounts and cloud explains the current local workspace. A display name is not a signed-in identity. The manual availability button sends an empty same-origin request only; it never uploads tasks, habits or history. The optional backend truthfully reports that accounts, cloud sync and subscriptions are unavailable. If it is absent or cannot be verified, local tools remain available. Sign-up, login, logout, password reset, payments and device sync are not implemented in this release.

A shared browser profile shares the same local workspace; this is not secure user-account isolation. Use separate profiles for local separation and keep verified JSON exports. The existing Data settings remain the place to export, preview/import or deliberately delete local records. Account export/deletion is a separate future service; no account currently exists to delete. Moving paths, browsers, ports or origins may open a different workspace: keep the old one until a deliberate restore is verified.

## Your first few minutes

Start with one task and one realistic focus block. The welcome guide introduces planning, habits and focus without forcing a modal on first load. Choose a workspace mode to tailor suggestions: Personal for everyday projects, Professional for work commitments, or Student for optional subjects and study tools. Changing modes keeps existing records.

Use Set up your workspace to choose a name, intention and daily/weekly goals. The daily focus goal is the total time you hope to focus; preferred focus block is the length of one session. Setup saves the block choice for review, then Review focus duration in Settings loads it into the existing timer form. Applying it needs confirmation and resets all three countdowns and unfinished session details. You can cancel and keep the current session.

Creating a habit is optional. An example plan is also optional and requires a separate confirmation. It contains unfinished tasks and an uncompleted habit, not fabricated activity. Existing tasks and habits are not replaced. A pending confirmation cannot add another example plan already added in another tab.

Skip for now saves valid setup choices when browser storage works. Resume quick setup and Restart setup guide are in Help/Settings. Restart resets guide progress, not productive records. If storage fails while pausing, typed choices remain in memory in that tab; reopen before refreshing or closing. This is recovery guidance, not a durable-save claim. If another tab changes setup/profile choices, saving stops and offers a confirmed Reload saved choices; cancellation keeps your typing.

## Plan a day

Capture an unscheduled task in Inbox, then choose a date when ready. Use Top 3 for a short priority list. Task advanced fields support tags, repeats, a prerequisite and reminder overrides; subtasks track individual steps. Estimates describe planned time. Entered actual minutes and completed focus/study records are separate measures.

Skip one recurring occurrence to keep the series. Stop future repeats preserves retained history. Reschedule uses the same task identity where possible. Undo is guarded: it refuses to overwrite newer edits. Available-time suggestions are local calculations and require preview/approval; they are not AI or an external calendar.

Month, Week and Day views share the same tasks. Month keeps up to three previews and reserves room for each type present. A square denotes an event and a diamond indicates an assignment due marker. Use **More**, or the type-and-count control on narrow screens, to open Day and inspect the full schedule. In Week and Day the separate Events and Any time rows stay visible when the hourly grid scrolls. Ordinary tasks may intentionally overlap. Student study planning applies stronger conflict checks. The preferred Sunday/Monday setting affects Planner display only. Historical habit, report and focus-history week definitions stay Monday–Sunday.

Customize the dashboard to hide or order cards, choose a layout and lead with your focus goal if helpful. Global Quick add remains available across pages; Configure quick actions pins or hides existing actions without deleting a feature.

## Habits and progress

Use a small weekly frequency goal when daily tracking is too rigid. Open a habit for its history, calendar heatmap, journal and schedule. Skip and pause options preserve history and are not free completions. Weekly streaks are measured in weeks, separately from day streaks.

Progress compares plans with retained activity. Milestones and personal records are read-only calculations from actual recorded tasks, habit checks and positive focus logs. Examples and future activity are excluded. Undo/edit/restore can change the results. Legacy tasks without completion timestamps do not receive invented dates. Heed storage warnings if completed timer history is only in memory.

## Focus and breaks

Each focus, short-break and long-break mode keeps its own paused countdown. Switching modes pauses rather than resets it. Use notes, a goal and distraction tracking during a session; review completed work afterward. Refresh recovery uses saved deadlines, and one tab owns the running timer.

The bell controls the completion chime. Browser/OS restrictions, sleep and suspension can delay it. Break music uses a supported external player and may need internet or a provider account. After a break, the existing stop/extend prompt offers 15 seconds to respond. This is not guaranteed background music control on every device.

## Reminders

Enable reminders in Settings and choose categories/times. Habit times stay in the habit editor. Task defaults and per-task lead overrides require a scheduled date; assignment deadlines and saved exams have their own category preferences. The Events category covers saved exams and standalone calendar events. Standalone events need a saved reminder lead. There is no external calendar connection.

In-app reminders need an open page. Desktop attempts also need permission, Web Locks, Web Crypto and usable IndexedDB notification receipt storage; denial/unsupported paths keep in-app reminders. Device-local times are recalculated after timezone changes. Missing DST times are skipped rather than silently moved. Sleep or tab suspension can delay checks. Closing FocusFlow stops them.

Snooze permits another attempt after ten minutes. Receipts are saved before native dispatch to limit duplicates across tested tabs; crashes or OS refusal can still hide an alert. There is no delivery guarantee, cross-device synchronization or closed-page push. PERSONALISATION-REMINDERS.md has exact caps, catch-up and retention rules.

## Student tools

Enable Student mode to organize subjects, weekly study goals, study blocks, exams, assignments, revisions and exam checklists. A deadline and a work slot are different. Recorded timer/manual study intervals power study reports; task estimates or entered actual minutes are not double-counted as recorded study time. FocusFlow cannot infer an unknown syllabus or unrecorded study.

## Backups and recovery

Use Settings → Data & recovery to export a JSON backup and check that it exists on your device. Browser download requests are not proof of a saved file. Normal backups include canonical records and preferences. Per-tab editor drafts, AI conversations and notification attempt receipts are separate. Export a conversation separately if needed.

Imports validate the file and show collection counts before replacement. Supplied collections replace their contents; omitted collections remain. Close other tabs, keep the requested recovery download and check restored IDs/history. Imported timers stay paused. Never test restores in your daily-use profile.

If storage is full, denied, corrupt or from a newer schema, read the warning. Keep original bytes/recovery downloads; do not delete records or clear browser data as a first response. Recovery files can require manual repair and are not a promise that corrupt content will import. LocalStorage is not transactional or encrypted.

Data deletion requires the exact phrase DELETE and confirmation. It removes this browser location’s FocusFlow records/settings and this tab’s caches, not downloaded backups or other profiles. It cannot be undone in the app.

## AI, privacy and help

Local day planning and saved-record insights work without AI. Live AI requires a configured same-origin backend and a server-only provider credential; ChatGPT access is not API credit. See [AI setup](../AI-SETUP.md). Sharing categories start off. Every request previews its destination and exact payload; your question can itself reveal private information. Proposals enter the existing editor and require Save. There are no autonomous record edits or fake offline AI replies.

Open Help on any page for context and keyboard shortcuts. Ctrl/Cmd+K opens search; Q opens quick actions; Escape closes dialogs. Letter shortcuts pause in text fields/dialogs and can be disabled. About and privacy opens a full feature/privacy/requirements page. The feedback form previews and downloads your voluntary report; nothing is submitted automatically. Choose a sharing channel yourself and omit secrets or private record details.

## V5.20 shortcuts through the workspace

- In Tasks, **Quick capture to Inbox** accepts a title and keeps the field ready for another task. Use **New task** when you already know the date, time or prerequisites. In selection mode, **Add a tag** applies to the displayed selection through one guarded save.
- The dashboard shows each Top 3 item in order, including whether it is complete, next or waiting on a prerequisite. A saved date remains in place. The adjacent figures separate task completion, scheduled habit check-ins and focus minutes.
- In Habit details, use **Earlier weeks** and **Latest weeks** to browse check-ins without changing history. Select a day to review its status and journal. A past scheduled date can still be checked in. Paused, skipped and unassessed days have separate states.
- The calendar date jump preserves the current view. Study availability reserves saved timed events and tasks across subjects. Clicking a free slot pre-fills a study block that fits and opens the editor for review. Study reports can move between weekly or monthly periods.
- **Fill standard presets** changes only the form. Select **Save preset buttons** to apply them. The current countdown continues independently.

## V5.20 planning

In the hosted demo, open **Assistant** and choose **Plan a study block**. Enter a topic and a time window for today. The suggested block splits time between recall, checking your notes and a practice question. With record access enabled, timed commitments are excluded. In **Plan today**, enter a specific goal for a single block or leave it blank to plan from saved tasks. Review suggestions before adding anything to Planner.

Use **Local assistant** for a rule-based suggestion you can leave, revise or follow yourself. Use **Tasks → Make room in your day** when you want to preview and deliberately apply a schedule. Timed calendar events and their recurring exceptions reserve occupied time. A newly occupied slot requires a fresh preview.
