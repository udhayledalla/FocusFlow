# Personalisation, reminders and milestones

## Dashboard and working style

Use the existing dashboard customization dialog to hide or rearrange widgets and choose balanced cards, one focused column or compact overview. Choose whether the daily briefing leads with tasks/habits or your focus goal. Defaults can be restored; guarded undo refuses to overwrite a newer choice.

Configure quick actions from the global quick panel or Settings. Pinning establishes an explicit order; other visible actions still follow usage. Hiding removes no feature. Use automatic defaults clears only the quick-action customization. If all actions are hidden, Configure remains visible.

Settings → Your working style saves display density, an optional same-day work window and working days, planner week start, default calendar view and milestone preferences. At least one working day and an end after the start are required; overnight work windows are unsupported. Enabling hours initializes the local planning form. Suggestions remain a preview and need approval; preferences do not reschedule existing records or reset the timer. You may manually plan outside preferred hours/days.

The Sunday/Monday choice changes Planner Month/Week display only. Weekly habit assessments, analytics and focus-history calendars keep their existing Monday–Sunday definitions, preserving historical results. Profile/display name, daily intention, focus goals and Pomodoro durations use their existing settings forms.

Saved preferences persist after refresh/export/import. If another tab changes the same settings while you type, your choices remain visible; Save rejects the stale draft and Reload saved preferences asks before replacing it. These new unsaved settings forms are not restored after refresh. Existing task/habit/editor draft recovery remains available.

## Reminder setup

1. In Settings → Notifications, enable the master reminders switch. Review categories; only the existing habit-reminder behavior is enabled by default. Other new categories are opt-in.
2. Set habit times in each habit. Enable tasks for dated tasks, deadlines for assignment due dates and events for saved exams and standalone calendar events. Set the reminder lead in the standalone event editor. No external calendar is connected.
3. Set default leads, the clock time for untimed items, and the daily focus invitation. Task advanced fields can override the task lead from 0 to 1,440 minutes; blank means default. Inbox tasks require a scheduled date. Exams use the exam/deadline lead; they do not also generate a duplicate generic task reminder.
4. In-app reminders work without desktop permission. Desktop notifications additionally need the notifications switch, browser permission, Web Locks, Web Crypto and usable IndexedDB receipt storage. The permission button shows denied/unsupported outcomes; changing an OS/browser denial usually requires browser settings.
5. Snooze waits ten minutes and permits a fresh attempt. Dismiss suppresses that occurrence; habit dismissal applies to the local day. Task/deadline identities include schedule and lead, so rescheduling can create a different eligible occurrence.

Times follow the device timezone, not a stored fixed offset. An open-page check recomputes due times after a zone change. A DST clock time that does not exist is not shifted silently; a repeated clock time uses the first occurrence, with one stable identity. Habit reminders apply to the current local day. Task, deadline and event catch-up is bounded to 24 hours; there is no arbitrary backlog replay.

Daily focus invitations run on preferred working days, within the configured window if enabled, when the saved daily goal is unmet and no timer is running. Existing timer chimes remain the sound mechanism; native notifications are silent to avoid an extra chime. Completion reminders must be enabled when an open tab observes completion; their queue expires after 15 minutes and clears on pagehide. Closing the tab does not schedule later completion delivery or replay it on reopen.

## Delivery and duplicate limits

Checks run on the existing open-page heartbeat. Sleeping devices, suspended tabs, background throttling and OS policy can delay or hide alerts. **There is no service worker push scheduler, closed-page notification service, or delivery guarantee.** The reminder centre explains this in the UI.

When Web Locks and Web Crypto are available, same-version tabs serialize checks and receipt mutations for their current workspace generation. Saving the receipt before constructing a native notification prevents duplicate attempts in the tested tab/reload cases. A crash, OS refusal or constructor failure after the receipt can produce no desktop alert; the in-app reminder remains. No retry is implied until an explicit snooze/new occurrence. This is a local at-most-attempt design, not exactly-once delivery or cross-device sync.

If required storage fails, the UI reports the error, keeps in-memory in-app alerts, and makes no desktop attempt. If Web Locks or Web Crypto is absent, native attempts are suppressed and in-app alerts remain. An old in-flight async check is fenced from a restored/deleted workspace or pagehide. Notifications already shown by the OS cannot be recalled. Restoring older receipt state can make an eligible occurrence appear again.

The centre computes at most 500 due candidates and initially displays 20 with Show more. Generated dismissal metadata older than 35 days may be pruned; tasks, habits and history are never pruned by this cleanup. Habit receipt keys remain compatible with existing data.

Names are hidden from OS text by default. Opting into names may expose them on a device lock screen. No notification content is sent to a remote push server by this feature.

## Milestones and personal records

Progress displays supported milestones from current task completions, positive-minute focus logs and scheduled non-skipped habit checks/streaks. Optional quiet celebration appears inline only for a newly supported milestone while viewing Progress. There is no pressure notification, fabricated statistic, confetti or reward for opening pages.

Demonstration records and future activity are excluded. Weekly focus consistency means at least three distinct recorded dates in a Monday-starting week. Day and week habit streak records are separate units. Task-day records need a genuine completion timestamp; a legacy completion with no timestamp is never assigned an invented date.

These are read-only calculations, not a durable award ledger. Undo, changed schedules/history, deletion and restore can alter them. Timer history held in memory after a storage error can temporarily support a result; heed the existing storage warning and back up/recover before relying on durability. A separate historical timer counter may exceed the detailed log; the dashboard now labels that distinction and preserves the counter.

## AI foundation

Use my preferred working hours fills editable request fields only. It does not send preferences automatically. Sharing categories remain opt-in and each live request still requires an exact payload preview. Existing task suggestions enter the reviewed editor and require Save. Live service setup and evaluation remain outstanding; AI editing of existing records is deferred. See AI-SETUP.md.

## Atomic desktop-attempt receipts

A real two-tab stress reproduction found duplicate desktop attempts when renderer LocalStorage caches were stale even under Web Locks (five failures in20 pre-fix repetitions). Desktop attempts now require a successful atomic IndexedDB claim as well as the existing preference/permission/Web Locks/Web Crypto checks. Without receipt storage, in-app reminders remain and an explicit error is shown; no desktop attempt occurs. This is at-most-one attempt per identity within retention, not guaranteed OS delivery or background scheduling.

The separate local database **FocusFlowNotificationReceipts**, schema1, stores only opaque SHA-256 attempt keys and expiry values. No task/habit titles, notes or canonical records are stored there. Snooze/new workspace/date identities are separate. Generated entries expire logically after35days and are pruned on the next claim; a20,000-entry capacity fails closed. This metadata is excluded from normal backups. Local deletion requests best-effort receipt clearing; browser site-data removal clears it fully. A crash/reload can interrupt cleanup; old generation keys cannot dispatch into a new workspace. A claim saved before a crash/storage/display failure may suppress a later retry; use the in-app reminder/snooze instead of assuming desktop delivery.

Six isolated native IndexedDB tests cover concurrent claims, deliberately stale LocalStorage visibility, unavailable/failed receipt storage, retention/snooze identity and metadata clear. Batch 17 documented the original stress test. Batch 20 reran the receipt regression suite. No real personal IndexedDB or browser profile was accessed.
