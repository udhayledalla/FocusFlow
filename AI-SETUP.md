# Using the V5.20 assistant

**Start offline.** Open **Assistant** in the demo or **FocusFlow AI** in the standalone app. Under **Local assistant**, choose a topic. Time-based requests use today’s available hours. For a large goal, enter what you want to finish. Select **Get local guidance**. This uses rules on your device and works without internet, a key or payment. Enable the local-records checkbox only if you want personalized suggestions. Clearing it removes the previous local result. It never enables provider sharing. These read-only suggestions are separate from the live conversation and its export.

**For an optional live conversation**, use the backend-served address below. Double-clicking the HTML or serving the static folder provides no AI API. Checking the connection makes a same-origin status request and displays the configured model. A configured key alone cannot establish provider access. Review the exact request before sending. Once a valid response is received, the UI can identify the responding model for this tab. Provider billing and account access remain the owner's responsibility.

**If a request fails**, the question stays available. A model or project access error calls for checking the server-side model name and project permissions. Review and retry opens consent again. If the request timed out or was cancelled, confirm before retrying because the provider may already have started processing. Local assistant remains available independently.

# FocusFlow AI setup

Batch 26 includes an integrated assistant interface and a real OpenAI Responses API adapter. **Live AI was not configured or verified during development.** Browser contract tests use explicitly synthetic responses; proxy tests use real loopback HTTP requests with a mocked provider transport. No provider account, paid API request or user's real records were used.

## Architecture

The standalone HTML retains all existing local productivity features. Live AI needs the supplied Node backend, which serves the same HTML and proxies only approved requests to https://api.openai.com/v1/responses. A standalone file cannot securely hold an API secret. The proxy therefore rejects cross-origin/file-origin AI requests; open its served copy for live AI. There is no arbitrary upstream URL, browser API-key field, tool execution or direct AI write to records.

Browser → per-request sharing review → same-origin /api/assistant → OpenAI Responses API → validated text/proposals → existing task editor → explicit Save task.

## Local setup

1. Install Node 22 or later. Extract the complete release folder.
2. Copy backend/.env.example to backend/.env. Keep that file private and out of ZIPs/repositories. Set OPENAI_API_KEY to your own provider credential **on the server only**. Never paste it into FocusFlow, browser developer tools or chat.
3. OPENAI_MODEL defaults to gpt-5-mini. Confirm model availability and Structured Outputs support in your provider account; another compatible model may be set on the server. This release requests minimal reasoning for gpt-5-mini to preserve the bounded response budget.
4. From the release directory run:

       node --env-file=backend/.env backend/server.mjs

5. Open http://127.0.0.1:8787/ in your browser. Use FocusFlow AI → Check AI connection. “Configured” confirms only that the backend has a key, not that billing/model permissions or a live response have been tested.
6. Choose optional sharing categories in Settings → FocusFlow AI & privacy. Ask a question, review the exact payload/destination, then choose Send to AI. Review every proposed task in the normal task editor before saving it.

All record categories and prior conversation sharing start off. Supplying a question may itself reveal personal information, even when every category is off. Do not share sensitive details. Changing from file:// to the backend origin can create a separate browser workspace: export/verify a normal backup first and restore it in the served copy if needed. Keep your previous app and pre-upgrade backup unchanged.

## Costs and limits

API usage has separate provider billing and model/account limits. ChatGPT access is not proof of API credit or model access. Cost depends on input, output and reasoning tokens at current provider prices. Review the official pricing page and your account billing controls before enabling access. We do not supply API credits or claim a hard monetary spending cap.

The proxy allows 6 requests/minute, 60/hour and one concurrent provider request per process. Requests are at most 32,000 bytes, up to 9 messages, with the final question at most 4,000 characters. Output is bounded to 1,800 tokens and 128,000 received bytes; at most six validated task proposals are accepted. A short/incomplete/refused reply is an error, not a partially applied plan. Provider timeout is 25 seconds, browser timeout 30 seconds. No automatic retry is sent. Cancelling a request may not prevent provider charges once processing started. Budget counters reset on restart and are not a distributed limiter.

## Privacy and history

Only the previewed request is sent. Optional summaries are capped at 30 pending tasks, 20 habits, 20 active subjects and 7 daily focus totals. Local date/time, timezone and user-supplied available hours support relative-date interpretation. Automatic context excludes task descriptions, journals, notes, distractions, API keys and other unrelated storage. Full messages are included only if prior-conversation sharing is enabled; replies can contain information shared earlier.

The adapter sets store:false and does not create a provider conversation or response-ID chain. This is **not** a promise of zero provider retention: API logging, abuse monitoring and account controls follow provider policies. The Node service stores no user records or chat database and does not log request bodies, replies or credentials. Browser records and per-tab history remain unencrypted.

Conversation history/unsent questions are in this tab's sessionStorage (20-message and 256 KiB bounds). They can survive ordinary reload but may disappear on tab close or eviction. No old message is silently evicted. Export before clearing a full history. Normal backups include AI privacy preferences but exclude per-tab conversation/draft caches. Corrupted/out-of-band history bytes are retained for raw export. Copy/export files are manual recovery documents, not normal importable backups.

## Public deployment

Batch 16's account-readiness display does not change this proxy's security model. The legacy optional operator Basic-auth gate is a single server credential, not a tenant identity database. No sign-up, password reset, individual billing or cloud workspace isolation is provided. Never reuse it as a multi-user login system. See docs/SYNC-PROTOCOL.md and docs/DATA-LIFECYCLE.md for the future account boundary.

The supplied service binds to 127.0.0.1. It is a single-user foundation, not a hosted multi-user service. For remote use, place it behind a reviewed HTTPS reverse proxy, preserve the configured Host header, and set FOCUSFLOW_ORIGIN to that exact HTTPS origin. Non-loopback origins require FOCUSFLOW_USERNAME and a FOCUSFLOW_PASSWORD of at least 16 characters; browser Basic authentication protects both app and API. Do not expose the development port publicly or disable origin checks/CORS protections.

Production still needs secret management, credential rotation, operational monitoring, shared rate/billing limits, per-user authentication/authorization and an explicit retention policy. No public service was deployed in this sprint. Deployment CSP must accommodate the existing standalone script and permitted music embeds; it has not been enforced or certified here.

## Official integration references

Checked 2026-11-30; these explain the adapter contract and may change independently of this release:

- [Responses API](https://developers.openai.com/api/reference/resources/responses/methods/create)
- [Structured Outputs](https://developers.openai.com/api/docs/guides/structured-outputs)
- [GPT-5 mini](https://developers.openai.com/api/docs/models/gpt-5-mini)
- [Current API pricing](https://developers.openai.com/api/docs/pricing)
- [API data controls](https://developers.openai.com/api/docs/guides/your-data)

## Batch 14 working preferences

Use my preferred working hours copies configured hours into editable planning request fields. It sends nothing automatically. Existing scope controls and per-request review remain mandatory. Creating new task proposals still uses the reviewed editor. AI editing existing records is deferred until live configuration and dedicated conflict/approval tests are available.

## Static beta boundary

The supplied production/ bundle has no live AI backend or runtime secret. Do not expose this single-operator Node proxy to beta testers. Keep API keys out of static hosting/frontend variables. Public live AI needs independently configured identity, abuse budgets and reviewed infrastructure; none was deployed or tested here.
