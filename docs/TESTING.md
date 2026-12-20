# Testing FocusFlow

## Quick verification

From the repository root, use Node 22+ and Python 3.11+. The browser tooling is only needed for development. Run these commands on a fresh copy.

```sh
npm ci --ignore-scripts
npx playwright install chromium
npm run build
npm run test:build
npm run test:deployment
npm run test:site
npm run test:local-assistant
npm run test:rc
```

Set `CHROMIUM_PATH` to a compatible Chromium executable when using a system browser. On Linux some older suites expect `/usr/bin/chromium`. To use the Playwright installation instead in a POSIX shell, run this before the tests.

```sh
export CHROMIUM_PATH="$(node -p "require('playwright').chromium.executablePath()")"
```

The build creates a standalone app, the five-file compatibility directory and the public site. The deployment tests verify exact output, security headers and rejection of unexpected files. The site test starts an isolated HTTP server unless an approved HTTPS origin is supplied. CI uses these checks and has read-only repository permissions. It never publishes the site.

## Cross-browser verification

The default site test uses Chromium. To exercise the full portfolio and demo in two more desktop engines, run these commands in a POSIX shell after the build.

```sh
npx playwright install firefox webkit
FOCUSFLOW_ENGINE=firefox npm run test:site
FOCUSFLOW_ENGINE=webkit npm run test:site
```

On Windows PowerShell, set `$env:FOCUSFLOW_ENGINE = "firefox"` or `"webkit"` before `npm run test:site`. Remove the setting with `Remove-Item Env:FOCUSFLOW_ENGINE` when finished. Linux users may need Playwright's system libraries. Each run uses a clean browser context, checks all four gallery screenshots at a narrow width, scrolls them using the keyboard and verifies that Escape returns focus. The same commands accept `-- https://YOUR-PROJECT.pages.dev/` after approval and deployment.

Use `npm run test:compatibility` and `npm run test:compatibility:webkit` for additional checks on the standalone app, including backup recovery and multiple tabs.

## Additional coverage

| Command | Purpose |
| --- | --- |
| `npm test` | Longer regression sequence for tasks, habits, focus, study, storage, drafts, optional services and related workflows |
| `npm run test:static` | Inline script, content policy, DOM and local-file probe. A browser policy may block local files. |
| `npm run test:protection` | Backup validation, stale data, failed writes and rendering safeguards |
| `npm run test:a11y` | Additional automated accessibility checks with axe-core |
| `npm run test:ai` | Private proxy and integration with simulated provider responses |
| `npm run screenshots` | Recreate the four portfolio images with fixed, fictional records in a clean browser context |

Results in `test-results/` are local working files. They can contain paths and generated screenshots. Keep them out of Git. The older upgrade and evidence scripts are for archive comparisons and require previous releases or a complete matching evidence set. They are separate from site verification.

Desktop engine tests leave physical phones, Safari itself and screen readers unverified. Review keyboard navigation, backup and recovery, local storage and the final HTTPS origin before sharing the link widely. [Deployment instructions](DEPLOYMENT.md) include the live check.
