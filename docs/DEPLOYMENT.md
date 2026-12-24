# Static deployment

## GitHub Pages release

The public repository uses the root of the gh-pages branch. Build and test first. Copy only the generated dist files to a clean publishing directory, omit _headers, add an empty .nojekyll, and set the 404 page's recovery link to /FocusFlow/app/. Push that directory to gh-pages. Updating main runs checks and does not replace the live deployment. The demo resolves its capability file relative to its parent directory. It needs no backend.

GitHub Pages ignores custom header files. The HTML includes a content security policy and a no-referrer policy. The demo blocks framed use in its script. Other sites on the same GitHub Pages hostname share the browser storage origin. Use fictional records and a separate browser profile. Use a dedicated origin with custom response headers for sensitive use. The HTTPS test below assumes a domain-root host with header support.

## Rebuild and review

```sh
npm run build
npm run test:build
npm run preview
```

Open the [portfolio](http://127.0.0.1:8765/) and [app](http://127.0.0.1:8765/app/). The server binds to loopback by default. Ctrl+C stops it. For a repeatable browser check see [testing](TESTING.md).

| Path | Contents |
| --- | --- |
| `dist/` | Complete static site, with only the intended public assets |
| `dist/app/index.html` | App with local planning and disabled live AI controls |
| `dist/app/welcome.html` | Introductory page |
| `dist/api/foundation` | Static local-mode JSON |
| `dist/_headers` | Response rules for compatible static hosts |
| `production/` | Separate five-file compatibility output for the original tests |
| `focusflow_v5_20.html` | Full standalone build for personal use and the optional private server |

## Host on a free plan

After the owner approves publication, use [Cloudflare Pages Direct Upload](https://developers.cloudflare.com/pages/get-started/direct-upload/). Choose the Free plan, create a Pages project, and upload the contents of `dist/` as a directory or a ZIP with `index.html` at the top level. Choose a project name without personal details. Review the name and files before deploying. Use the assigned `pages.dev` address. Avoid paid upgrades, domains, Functions, analytics and script injection.

A direct upload leaves repository visibility independent of the website. Future updates use a new upload to the same project. The included [Netlify configuration](../netlify.toml) is an alternative for a separately approved Git-linked site and specifies the same output. A connected build may automatically publish future pushes. There is no deploy step in the GitHub checks.

## Check the final address

1. Open the assigned HTTPS address in a new private browser window. Confirm the portfolio, screenshots and demo work without logging in. The app URL should end in `/app/`.
2. Save a fictional task, verify it in Planner, refresh, and check that the record remains. Try a local suggestion. Avoid real work in this test.
3. From the matching source build, run `npm run test:site -- https://YOUR-PROJECT.pages.dev/` with the actual approved address. This checks live delivery against the local files, HTTP security headers, the local-only capability file, a missing route and the main browser journey. No provider request or real record is needed.
4. If the app is blank, check that the host has preserved the script bytes. Turn off automatic HTML rewriting and JavaScript injection. If headers are missing, verify that `_headers` was included at the top level and is supported by the selected host.
5. Put the verified portfolio URL in the repository’s About section. Keep a private copy of the last good site ZIP. Redeploy it to the same project if needed. Changing the hostname changes which local records the browser can see.
