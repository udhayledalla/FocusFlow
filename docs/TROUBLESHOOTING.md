# V5.20 first-use troubleshooting

| Symptom | What to do |
|---|---|
| The welcome page opens instead of my planner | Choose **Open FocusFlow**. Bookmark the app address on that same origin. |
| Double-clicking the HTML is blocked | Use the loopback launch instructions in [Getting started](GETTING-STARTED.md). An enforced browser policy can block every local file. |
| A reminder did not appear after the browser closed | Reopen the app and check in-app reminders. Browser or OS permission, tab suspension and device sleep affect delivery. |
| The assistant cannot connect | Use the local planning tools. The static release has no live AI service or provider key. |
| A backup export was requested but the file is missing | Check the browser's downloads and storage warning. Verify the file exists before changing locations or deleting records. |

# FocusFlow troubleshooting and privacy

## The new version opens an empty workspace

Return to the exact file path or web address and profile you previously used. In **Settings → Data & recovery**, select **Export backup** and check the saved JSON file. In the new workspace, preview **Restore backup** and review its date and collection counts. Keep the source file and backup until the new workspace has been checked.

A backup only supplies the collections listed in its preview. The other collections stay in place. Stop before confirming if the counts or source date look wrong. Close other tabs that share the workspace. Downloaded copies contain ordinary readable JSON, so keep them with private files.

## Browser storage is unavailable or a backup is flagged incomplete

Keep the affected tab open. Read the recovery message and retry once the browser can read and write storage. A complete backup can be restored through the review flow. **Export recovery copy** may download some readable values when the workspace is damaged. An incomplete diagnostic cannot be used as an ordinary backup. If direct file access is restricted, use the local HTTP launch in [Getting started](GETTING-STARTED.md) and restore a complete copy in that new location.

## Calendar and reminders

Use **Jump to date** to move without switching the current Calendar view. Timed tasks and saved timed events reserve available study time. Add external commitments as calendar events if you want to account for them. Reminders depend on an open page, current permissions and browser scheduling. Sleep can delay notifications. Browser settings control native alerts.

## Optional network features and reporting

Everyday planning, habit and timer records are processed locally. External music is contacted when you choose to load it. Live AI needs a separately configured backend and reviewed sharing consent. A support or feedback report can be previewed and downloaded for sharing at your discretion. Remove personal records, private notes and secret credentials before sending one. See [privacy and security](PRIVACY-SECURITY.md).

## Local guidance and live AI

If a static copy reports an unavailable AI endpoint, use **Local assistant** directly above the chat. Enable local-record access to include your calendar and tasks. For live use, open the Node-served address, check the configured model, then preview a question. A 403 or 404 from the provider can mean the project lacks model access. See [AI setup](../AI-SETUP.md).
