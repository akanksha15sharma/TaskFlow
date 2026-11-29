# GitHub and Vercel deployment

TaskFlow is prepared as a static Vite SPA. Deployment requires no application server, environment variables or database. Source is published to [akanksha15sharma/TaskFlow](https://github.com/akanksha15sharma/TaskFlow) on `main`, with SSH origin `git@github.com:akanksha15sharma/TaskFlow.git`. Vercel deployment is pending account connection; no production URL has been issued or verified in this session.

## Configuration

| Item | Configuration |
| --- | --- |
| Node | `>=22.12.0 <23` in package metadata; `.nvmrc` selects 22 |
| Install | `npm ci` using the committed `package-lock.json` |
| Build | `npm run build` (`tsc -b && vite build`) |
| Output | `dist/`, explicitly configured in Vite and Vercel |
| Base URL | `/`, appropriate for a Vercel root-domain deployment |
| Source maps | Disabled for production |
| Router | Browser-based React Router with Vercel fallback to `/index.html` |
| Static files | `public/favicon.svg` copied to the build root |
| CI | GitHub workflow runs `npm ci` and `npm run verify` on main pushes, pull requests and manual dispatch |

Node is limited to the tested 22.x major because an open-ended `>=` range can select a newer major on Vercel. Node 22 is listed among Vercel's supported versions. [Vercel Node version selection](https://vercel.com/docs/functions/runtimes/node-js/node-js-versions).

`vercel.json` uses the current documented Vite SPA rewrite. Static build assets are served by the platform; client routes such as `/projects/project-placement/tasks` fall back to the HTML shell and are resolved by React Router. Do not change `base` to the GitHub repository name: GitHub stores the source here, while Vercel hosts at the domain root. GitHub Pages would require a separate hosting configuration. [Vercel Vite guide](https://vercel.com/docs/frameworks/frontend/vite).

```mermaid
sequenceDiagram
    actor Visitor
    participant Vercel as Vercel static hosting
    participant Browser
    participant Router as React Router
    Visitor->>Vercel: Open /projects/project-placement/tasks directly
    Vercel-->>Browser: index.html through SPA rewrite
    Browser->>Vercel: Request hashed JavaScript, CSS and favicon
    Vercel-->>Browser: Built static assets
    Browser->>Router: Resolve original browser URL
    Router-->>Visitor: Render project tasks or missing-record recovery
```

A missing application route still receives the SPA shell; the client shows the Not Found page. This static setup does not provide server-side per-route HTTP 404 responses or per-task social metadata.

## Metadata and favicon

`index.html` includes a descriptive title, English language, viewport, description, theme color, Open Graph text, Twitter summary metadata and JavaScript fallback text. The favicon is a small local SVG matching the app's indigo checkmark branding. It has no external asset dependency.

A canonical URL, `og:url`, social image URL and README live-demo link are intentionally omitted until an actual production domain is known. After deployment, add the real HTTPS URL if you want those fields. React updates page titles on navigation; link-preview crawlers generally see the static shell metadata.

## Local validation

```bash
nvm install
nvm use
npm ci
npm run verify
npm run preview
```

If dependencies are already installed and unchanged, start with `npm run verify`. Preview normally serves at `http://localhost:4173`. Use the printed URL if that port is occupied. Preview requires a successful build and is not the production hosting service. [Vite static deployment guide](https://vite.dev/guide/static-deploy.html).

`verify` runs all unit/integration/rendered-route tests, builds with TypeScript checking, then validates the output HTML's referenced JS/CSS/favicon files, metadata, dashboard code splitting and absence of source maps. The deployment suite also checks package/lock consistency and checks the required ignore rules. Git ignore behavior is also checked separately in an isolated temporary fixture. These checks do not emulate Vercel's edge network.

```mermaid
flowchart LR
    Lock[Committed package-lock.json] --> Install[npm ci]
    Install --> Tests[npm test]
    Tests --> Types[TypeScript checks]
    Types --> Bundle[Vite creates dist]
    Bundle --> Artifacts[Check production assets and metadata]
    Artifacts --> Ready[Ready to commit and deploy]
```

## GitHub source and automatic publishing

The initialized repository contains the four present-day import commits and a merge preserving GitHub's initial README commit. `main` tracks `origin/main`; publication was verified at `72a9716` before this deployment documentation update. Preserve this history and use normal pushes.

For every completed change, run the relevant checks, stage only that change, commit with a descriptive message and push to `origin main`. The user has authorized this workflow in `AGENTS.md`. Do not commit generated `dist` or dependencies.

```bash
git status --short --branch
npm run verify
git add <changed-source-or-documentation-files>
git diff --cached --check
git commit -m "Describe the completed change"
git push origin main
git fetch origin
git rev-list --left-right --count main...origin/main
```

A result of `0 0` confirms local and fetched remote history agree. Check `git status --short` for a clean working tree.

The ignore rules exclude `node_modules`, `dist`, environment files, Vercel's local project link, logs, coverage, editor state, TypeScript caches and `taskflow-backup*.json` exports. Commit source, docs, configuration and `package-lock.json`. No `.env` file is required. If future client code uses `VITE_*` variables, their values are bundled into public JavaScript; they cannot hold server secrets.

## Deploy through Vercel

1. Connect the Vercel account, then import `akanksha15sharma/TaskFlow` through the Vercel GitHub integration. Grant access to this repository if it is private. Select `main` as the production branch.
2. Select the repository root as Root Directory. If you put TaskFlow inside a larger repository, select its subdirectory instead.
3. Confirm the **Vite** framework preset and **Node 22.x**.
4. Keep install command **`npm ci`**, build command **`npm run build`**, output directory **`dist`**. The checked-in `vercel.json` supplies these values.
5. Leave environment variables empty for the current application.
6. Deploy, then perform the smoke checks below before sharing the link.

The GitHub workflow checks out source, selects `.nvmrc`, caches npm downloads, installs the lockfile and runs `verify`. It uses read-only repository permission and no deployment tokens. Action usage follows the official [checkout](https://github.com/actions/checkout) and [setup-node](https://github.com/actions/setup-node) documentation.

```mermaid
flowchart TD
    Change[Complete a change] --> Local[Run relevant checks and verify]
    Local --> Main[Commit and push to GitHub main]
    Main --> CI[GitHub Actions tests and production checks]
    Main --> Production[Vercel Git integration builds production]
    Branch[Optional pull request branch] --> Preview[Vercel preview deployment]
    Preview --> Review[Review preview and CI before merge]
    Review --> Main
    Production --> Smoke[Check deep links, assets and workflows]
    Smoke --> Share[Share the production URL]
```

CI and Vercel run independently by default. Vercel's build command checks types and bundles but does not run the full test suite. Configure the GitHub CI check as required before merging to `main` if you want an enforced release gate; the repository files alone cannot set that account-level rule.

## Release smoke checks

- Open and refresh `/dashboard`, `/projects`, `/my-tasks`, `/settings`, a real project overview, its `/tasks` route and an individual task URL.
- Check a made-up URL and a deleted/missing entity: the application should show its recovery page.
- Check network requests for JS/CSS/favicon; confirm they return actual assets rather than HTML and the dashboard chunk loads.
- Check both themes, phone/desktop layouts, keyboard navigation, charts and Kanban status updates.
- Create/edit a task, reload and confirm persistence. Export a backup, cancel an import/reset, then verify a confirmed operation using disposable demo data.
- Inspect the page title, description and favicon on the deployed domain.

Persistence is tied to browser origin: localhost, preview deployments and the production domain have separate localStorage. Deploying new static files does not centrally reset users' data. Export/import is the transfer path, and a demo task URL only resolves if that browser has the matching record.

For a bad release, use Vercel's deployment dashboard to promote a previous working deployment or revert the Git commit and push a new build. Static-code rollback does not restore browser data; use a JSON backup for that.

## Verification results

On 29 November 2026, `npm run verify` passed: **172 tests**, TypeScript checking, the production build and the production artifact checks. The built HTML resolves all three referenced JS/CSS/favicon files, the favicon is copied correctly, the dashboard remains a separate chunk and no source maps are emitted. Git ignore behavior was checked with Git in a temporary fixture.

The existing installed dependency tree was used for this verification; no fresh network install or GitHub-hosted CI run was performed. The CI workflow will run `npm ci` when the source is published. No application dependencies were added or upgraded.

## Deployment verification status — 29 November 2026

The complete `npm run verify` command passed again against the current application. An isolated headless Chrome session outside the socket-restricted sandbox loaded the production preview directly at `/dashboard`, `/projects`, `/my-tasks`, `/settings`, `/projects/project-placement/tasks`, `/tasks/task-resume` and `/missing-route`. Each route displayed its expected heading at viewport widths 375, 768 and 1440 pixels; the document did not overflow horizontally. The mobile navigation opened and closed successfully, and a project created through the native dialog persisted after reloading the Projects route. These are local production-build checks, not evidence of Vercel edge routing or an exhaustive visual/device review.

The Vercel plugin is available but unconnected. No Vercel CLI authentication, token or local project link is configured. GitHub access alone does not authenticate a Vercel account. Account connection is required to inspect remote project settings, import the repository, deploy and obtain the real production URL.

After connection, confirm the project settings above, wait for a Ready production deployment sourced from `main`, and run the release smoke checks on its HTTPS domain. Verify deep-link HTTP responses and asset MIME types, repeat the browser checks against that domain, then add the verified production URL near the top of `README.md`. Do not invent a `vercel.app` hostname or mark live verification complete before those checks pass.
