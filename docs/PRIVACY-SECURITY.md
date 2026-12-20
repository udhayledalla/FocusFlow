# Privacy and security

## What the demo stores

The workspace uses browser storage scoped to the site and browser profile. Tasks, habits, subject names, focus history and preferences can be visible to anyone sharing that profile. The app offers no cloud account, remote recovery, encrypted vault or cross-device sync. Use fictional examples on shared computers. Use a separate, dedicated site origin for this project.

Backups are plaintext. Store them privately. Per-tab drafts, optional conversations and local notification receipts have separate lifetimes. Reminders depend on the page staying open and on browser permission. [Recovery instructions](ROLLBACK-RECOVERY.md) explain how to export and restore a workspace.

## Network boundaries

| Action | What happens |
| --- | --- |
| Open the portfolio or demo | The host receives ordinary web request metadata such as IP address, requested paths and browser details. The portfolio uses local assets. No third-party analytics script is included. |
| Check service availability | The app fetches a static same-origin capability file. The file reports local mode. This check sends no task records. |
| Request local guidance | The built-in rules run in the browser. The local records checkbox is off by default. Turning it on allows local use in that tab. |
| Choose to load break music | A vetted Spotify or Apple Music embed contacts that provider. Its own privacy and playback policies apply. |
| Download feedback | Feedback is previewed and saved locally. The optional tab navigation totals require consent, reset on refresh and need separate approval for inclusion. The app has no automatic report submission. |
| Use the optional private server | A separately configured private build can forward reviewed content to OpenAI after confirmation. This service can cost money. The demo has no provider route and blocks its live client controls. |

## Deployment protections

The site build writes a fixed list of files and refuses unexpected output paths. It contains no Node server, private data, API credentials or source directory. The app pins its inline script by SHA-256, rejects inline event handlers and restricts network connections to its origin. Two HTTPS music frame hosts are permitted. The portfolio has a separate policy restricted to local scripts, fonts, styles and images.

The hosting rules request no caching, framing denial, no referrers, MIME protection and denied camera, microphone and geolocation permissions. Confirm these on the chosen host. Inline app styles remain necessary. A browser content policy cannot encrypt stored records or prevent a person with access to a shared profile from reading them.

## Before sharing

- Deploy only the generated site to a fresh origin. Avoid mixing other apps, untrusted scripts, HTML transformations or advertising with the workspace.
- Keep the private server, environment files, original releases, raw results, exports and user reports out of the upload. The server template in the repository deliberately has a blank provider key.
- Review the host’s actual logging and retention settings before inviting others. Do not collect personal data through public issues. If feedback is needed, agree on a private contact and retention process first.
- Treat automated checks as limited evidence. They do not establish legal compliance, browser support on every platform or independent security certification.
