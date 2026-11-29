# GitHub and Vercel deployment

TaskFlow is prepared as a static Vite SPA. Deployment requires no application server, environment variables or database. This task prepares local source/configuration only; no GitHub remote or Vercel project has been created and nothing has been published.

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

## Initialize and publish to GitHub

Git initialization was attempted in this workspace but failed because its `.git` directory is mounted read-only (`.git/hooks/: Read-only file system`). No repository, initial commit, staging area or remote was successfully prepared here. The source files and ignore configuration are ready. Run the following in a normal local checkout where `.git` is writable.

```bash
cd ~/Documents/TaskFlow
# Only if this directory is not already a Git repository:
git init -b main

git status --short
git add .
git diff --cached --stat
git diff --cached --check
git commit -m "Initial TaskFlow application"
```

If Git requests your identity, configure your own name/email for this repository and retry the commit. Do not use someone else's identity. If a repository already exists, retain its history and use its existing branch, or deliberately rename that branch to `main` with `git branch -M main`.

Create an empty GitHub repository named `TaskFlow` without generating a second README. Replace the account placeholder below with your own username:

```bash
git remote add origin git@github.com:YOUR_GITHUB_USERNAME/TaskFlow.git
git push -u origin main
```

If `origin` already exists, inspect it with `git remote -v` and use the correct existing remote rather than adding a duplicate. Authenticate through your GitHub credential manager or SSH setup; no credentials belong in the source tree.

The ignore rules exclude `node_modules`, `dist`, environment files, Vercel's local project link, logs, coverage, editor state, TypeScript caches and `taskflow-backup*.json` exports. Commit source, docs, configuration and `package-lock.json`. No `.env` file is required. If future client code uses `VITE_*` variables, their values are bundled into public JavaScript; they cannot hold server secrets.

## Deploy through Vercel

1. Open Vercel and import the GitHub repository.
2. Select the repository root as Root Directory. If you put TaskFlow inside a larger repository, select its subdirectory instead.
3. Confirm the **Vite** framework preset and **Node 22.x**.
4. Keep install command **`npm ci`**, build command **`npm run build`**, output directory **`dist`**. The checked-in `vercel.json` supplies these values.
5. Leave environment variables empty for the current application.
6. Deploy, then perform the smoke checks below before sharing the link.

The GitHub workflow checks out source, selects `.nvmrc`, caches npm downloads, installs the lockfile and runs `verify`. It uses read-only repository permission and no deployment tokens. Action usage follows the official [checkout](https://github.com/actions/checkout) and [setup-node](https://github.com/actions/setup-node) documentation.

```mermaid
flowchart TD
    Change[Make a feature change] --> Local[Run verify locally]
    Local --> PR[Push branch and open pull request]
    PR --> CI[GitHub Actions tests and production checks]
    PR --> Preview[Vercel preview deployment]
    CI --> Review[Review results before merging]
    Preview --> Review
    Review --> Main[Merge to main]
    Main --> Production[Vercel production deployment]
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

## Verification limits and handoff

The source/configuration checks and full build can run here. Live HTTP/browser verification remains blocked by the environment's localhost socket restriction. Git initialization is independently blocked by the read-only `.git` mount. No hosting account was contacted for deployment, and no live URL is claimed. Complete Git initialization/push and the Vercel release smoke checks from your normal development environment.
