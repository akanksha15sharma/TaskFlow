# GitHub and Vercel deployment

**Live application:** [taskflow-iota-two-78.vercel.app](https://taskflow-iota-two-78.vercel.app)
**Source:** [akanksha15sharma/TaskFlow](https://github.com/akanksha15sharma/TaskFlow)
**Git remote:** `git@github.com:akanksha15sharma/TaskFlow.git`
**Branch:** `main`, tracking `origin/main`

TaskFlow is a static Vite SPA. It needs no application server, environment variables or database. Browser data stays in localStorage on the production origin. The [live verification report](live-verification.md) records the release checks and screenshots.

## Production configuration

| Setting | Value |
| --- | --- |
| Repository / root | `akanksha15sharma/TaskFlow` / repository root |
| Production branch | `main` |
| Framework | Vite |
| Node | 22.x (`.nvmrc`; package engines `>=22.12.0 <23`) |
| Install | `npm ci`, using `package-lock.json` |
| Build | `npm run build` (`tsc -b && vite build`) |
| Output | `dist` |
| Vite base | `/` |
| Environment variables | None required |
| Source maps | Disabled |
| SPA rewrite | `/(.*)` → `/index.html` |

`vercel.json` declares the framework, commands, output directory and rewrite. Node selection is recorded in package metadata and `.nvmrc`. The live HTML and its referenced JavaScript, CSS and favicon were compared byte for byte with the verified local build. Vercel responded over HTTPS with the correct asset content types and successful deep-link responses. Vercel account settings and build logs were not accessed in this session; repository configuration and observable production behavior were verified.

The rewrite follows [Vercel's Vite SPA guidance](https://vercel.com/docs/frameworks/frontend/vite). Keep the base at `/`; the GitHub repository name is not a URL prefix on this deployment. See [Node version selection](https://vercel.com/docs/functions/runtimes/node-js/node-js-versions) for platform configuration.

## GitHub deployment workflow

The user has authorized automatic commits and pushes after each completed, checked change; `AGENTS.md` records that policy. Preserve existing history and stage only the files for the completed step. Generated builds, dependencies, credentials and user-data exports remain ignored.

```mermaid
flowchart TD
    Change[Complete a TaskFlow change] --> Checks[Run relevant checks and npm run verify]
    Checks -->|Fail| Fix[Fix and rerun affected checks]
    Fix --> Checks
    Checks -->|Pass| Commit[Stage selected files and commit]
    Commit --> Push[Push main to GitHub over SSH]
    Push --> CI[GitHub Actions runs npm ci and verify]
    Push --> GitIntegration[Vercel GitHub integration]
    GitIntegration --> Install[npm ci on Node 22]
    Install --> Build[TypeScript and Vite build]
    Build --> CDN[Publish dist over HTTPS]
    CDN --> Smoke[Check live routes and browser workflows]
    Smoke --> Evidence[Update release evidence and screenshots]
```

The repository includes a GitHub Actions workflow for main pushes, pull requests and manual dispatch. CI and Vercel build independently; this repository does not configure a required CI gate or prove account-level branch protection. For a Git-connected Vercel project, verify Settings → Git points to this repository with production branch `main`. Pull request branches can receive preview deployments. See [Vercel's GitHub integration documentation](https://vercel.com/docs/git/vercel-for-github).

For a new deployment, import this repository into Vercel, select the repository root, confirm the settings above, and deploy. For this existing deployment, reuse the project rather than creating another one. Confirm the Ready deployment's Git revision before treating a new push as live.

```bash
npm run verify
git status --short --branch
git add <files-for-the-completed-change>
git diff --cached --check
git commit -m "Describe the completed change"
git push origin main
git fetch origin
git rev-list --left-right --count main...origin/main
git status --short
```

A `0 0` history count and empty short status confirm the local branch matches fetched GitHub main with no working-tree changes. Verify the remote SHA independently with `git ls-remote origin refs/heads/main`. A successful Git push and a successful Vercel deployment are separate outcomes.

## SPA request and reload workflow

```mermaid
sequenceDiagram
    actor Visitor
    participant Vercel as Vercel CDN
    participant Browser
    participant Router as React Router
    participant Storage as Origin localStorage
    Visitor->>Vercel: GET /projects/project-placement/tasks
    Vercel-->>Browser: HTTP 200 index.html through SPA rewrite
    Browser->>Vercel: GET hashed JavaScript and CSS
    Vercel-->>Browser: JavaScript and CSS with correct MIME types
    Browser->>Storage: Read taskflow.workspace
    Storage-->>Browser: Validated workspace or first-visit setup state
    Browser->>Router: Resolve original browser pathname
    Router-->>Visitor: Render project tasks
    Visitor->>Browser: Change task status
    Browser->>Storage: Save versioned workspace snapshot
    Visitor->>Vercel: Reload the same deep link
    Vercel-->>Browser: SPA shell
    Browser->>Storage: Restore saved task status
```

Unknown paths also receive the SPA shell with HTTP 200, and React Router displays Page not found. Missing entities show Project not found or Task not found. This frontend does not return server-side per-entity HTTP 404s or task-specific social metadata.

## Local and live release checks

`npm run verify` runs the complete test suite, TypeScript/build, and production artifact checks. Use Node 22 and `npm ci` for a clean install; unchanged installed dependencies may be reused for a local verification run.

On the real HTTPS domain, verify:

- Root redirect; Dashboard, Projects, My Tasks and Settings; project overview/tasks and task details; archived and missing records; unknown routes.
- Fresh direct navigation and reloads, correct asset MIME types, and chart chunk loading.
- Both themes at phone, tablet and desktop widths, with no page-wide overflow. The Kanban region intentionally scrolls horizontally on narrow screens.
- Project and task create/read/update/delete, archive/restore, confirmation cancellation, activity and progress updates.
- Pointer and keyboard Kanban moves, cancellation, and the status-select alternative.
- Chart SVG geometry, counts, tooltips and theme styles; localStorage after full reloads.
- Real JSON export/import and destructive-action confirmation using disposable browser data.

[Live verification](live-verification.md) records the completed checks, their limits, and the captured production screenshots. Physical-device touch, assistive technology and exhaustive cross-browser testing remain separate checks.

## Data, metadata and rollback

The storage key is `taskflow.workspace`, containing a `schemaVersion: 1` envelope. Fresh visits show [personal onboarding](personal-workspace.md) and create no sample work; existing version-one workspaces remain supported. Localhost, Vercel preview URLs and the production hostname have independent data. Deployment updates static files; it does not migrate or centrally reset user workspaces. Export/import JSON is the transfer path between origins and browsers.

`index.html` supplies title, viewport, language, description, theme color, Open Graph text, Twitter metadata, local SVG favicon and JavaScript fallback text. React updates page titles during navigation. No canonical URL, social image or per-task server metadata is configured.

For a bad release, promote a previous working deployment through Vercel or revert the faulty source commit and push a new build. Verify the stable production URL after rollback. Static-code rollback does not restore localStorage; restore a user-exported backup if browser data also needs recovery. Never commit user backups, credentials, `.vercel` links, `node_modules`, or `dist`.
