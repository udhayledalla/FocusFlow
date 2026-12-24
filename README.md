# FocusFlow V5.20

**A free, local-first planner for students.** FocusFlow turns a list of assignments, events and habits into a plan for the next study session. It runs in a browser without a sign-up.

[Live portfolio](https://udhayledalla.github.io/FocusFlow/) · [Try the demo](https://udhayledalla.github.io/FocusFlow/app/) · [Run locally](#run-locally) · [User guide](docs/USER-GUIDE.md) · [How it works](#how-it-works) · [Privacy](docs/PRIVACY-SECURITY.md) · [Static hosting](docs/DEPLOYMENT.md)

[![The FocusFlow dashboard showing three priorities, a focus action and the daily plan](portfolio/images/dashboard.png)](portfolio/images/dashboard.png)

*The screenshots show a fictional week of schoolwork. A new workspace starts empty.*

## The problem

A calendar can tell you a report is due on Friday. That still leaves a question on Wednesday morning. With rehearsal this afternoon, when can you write the first draft?

FocusFlow connects the deadline to a work session. Add the report, give it a time estimate and record rehearsal as an event. Review a suggested time, pick the report as a priority, then start a focus timer. At the end of the week you can compare the time you planned with what you recorded.

## What you can do

| Area | What it supports |
| --- | --- |
| Dashboard and tasks | Capture an idea in the Inbox, choose three priorities, add subtasks and prerequisites, manage recurring work and save filtered views. |
| Planner | Review a day, week or month, track recurring events and assignment due dates, and check for conflicts before scheduling. |
| Habits | Choose daily, selected-day or weekly goals. Record check-ins, skips and pauses, then review history and journal entries. |
| Focus | Run a customizable Pomodoro, switch to a full-window timer, add ambient sound and record notes or distractions. |
| Student tools | Turn on subjects, exams, revision checklists and study reports. Compare recorded study time with a weekly goal. |
| Local assistant | Break down a goal or find free time using rules on the device. Reading workspace records is optional. Suggestions leave saved work unchanged. |
| Recovery | Preview a JSON backup before restoring. Recover drafts and handle stale edits across tabs. |

| [Planner](portfolio/images/calendar.png) | [Pomodoro](portfolio/images/pomodoro.png) | [Study](portfolio/images/study.png) |
| :---: | :---: | :---: |
| ![Month grid with study blocks and rehearsal](portfolio/images/calendar.png) | ![Countdown and sound options](portfolio/images/pomodoro.png) | ![Study minutes by subject](portfolio/images/study.png) |

## My role and AI assistance

FocusFlow is my personal project. For this release I set the priorities for the demo and documentation. I wanted students to be able to try the planner for free, keep the existing tools available and see a realistic example without sharing anyone’s private records.

I used AI-assisted development tools. For this release, OpenAI Codex helped review the code, prepare the repository, implement the portfolio and demo safeguards, write documentation and run automated checks. An AI image tool generated the landscape illustration. The screenshots were captured from the actual app. The in-app local assistant uses scheduling rules and works without a model or API key.

## How it works

FocusFlow grew in iterations. The [changelog](CHANGELOG.md) records the development sequence, including work on storage recovery, calendar visibility, onboarding and local scheduling. Three decisions illustrate the tradeoffs.

- **Keep planning on the device.** Browser storage removes the need for a hosted account database. It also ties records to one origin and browser profile. The app provides export and restore controls because changing browsers or clearing site data can leave a workspace empty.
- **Treat a schedule as a proposal.** A new event might arrive after a preview is created. The scheduler checks the saved event list again before applying the plan. This avoids committing an outdated suggestion.
- **Keep the standalone app portable.** [The build](build.py) combines ordered JavaScript modules, CSS and an HTML frame. It checks syntax and calculates the hash for the browser’s content security policy. The [site builder](scripts/build-site.py) adds a separate portfolio and a demo that blocks live AI requests.

## Run locally

Use **Node.js 22 or newer** and **Python 3.11 or newer**. The build needs no npm packages, secrets or external services. From the repository root run these commands.

```sh
npm run build
npm run preview
```

Open the [portfolio](http://127.0.0.1:8765/) or the [demo](http://127.0.0.1:8765/app/). Stop the server with Ctrl+C. If your system uses a different Python command, run the same scripts with that command, for example `py -3 scripts/build-site.py` and `py -3 scripts/serve.py` on Windows.

1. Choose **Add your first task**, type “Draft the field report” and save.
2. Open **Planner** to find the task on today's calendar.
3. Start a **Pomodoro**. Return to the dashboard or try **Assistant → Local assistant** in the demo.
4. Use **Settings → Student tools** for subjects and exams.

The standard standalone file, `focusflow_v5_20.html`, is generated alongside the site. Direct-file support varies by browser. The optional [private AI server](AI-SETUP.md) is separate, can incur provider charges and is unnecessary for the demo.

## Testing

The test tools are development dependencies. Use a disposable browser profile and fictional data.

```sh
npm ci --ignore-scripts
npx playwright install chromium
npm run build
npm run test:build
npm run test:deployment
npm run test:site
```

The site test checks actual HTTP responses, the gallery, keyboard controls, layout and automated accessibility at four widths. It creates a task, starts a timer, reloads the workspace and tests local guidance. `npm test` runs the longer regression suite. [Testing notes](docs/TESTING.md) explain test scope, browser selection and additional suites.

## Repository map

| Path | Purpose |
| --- | --- |
| [src/](src/) | HTML frame, styles and JavaScript modules in [build order](src/order.json) |
| [portfolio/](portfolio/) | Project page, interactive screenshot tour and artwork |
| [deployment/](deployment/) | Response headers, local demo controls, welcome and error pages |
| [scripts/](scripts/) | Build, validation, local hosting and screenshot capture |
| [tests/](tests/) and [qa-fixtures/](qa-fixtures/) | Automated checks and synthetic import samples |
| [backend/](backend/) and [foundation/](foundation/) | Optional private AI proxy and a separate reference workspace contract |
| [docs/](docs/) | Usage, data handling, recovery and release notes |

**Static hosting uses only the generated `dist/` directory.** The five-file `production/` output supports the original app tests. The public demo has no cloud accounts, sync, paid features or live model service. See [deployment](docs/DEPLOYMENT.md) and [privacy](docs/PRIVACY-SECURITY.md) before hosting.

## Credits

FocusFlow includes Manrope and Lucide icons. [Third-party notices](LICENSES.txt) cover these assets. No separate open-source license has been selected for the project code.
