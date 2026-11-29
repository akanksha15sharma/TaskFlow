# TaskFlow

**A responsive project and task manager built for placement preparation.**

TaskFlow brings project progress, Kanban boards, personal assignments and workspace activity into one frontend application. It is a portfolio project designed to make React architecture, TypeScript models and state management easy to demonstrate in interviews.

## Features

- **Dashboard:** live statistics, Recharts task distributions, project progress, upcoming deadlines, recent activity and quick actions.
- **Projects:** create, edit, search, archive, restore and delete projects with progress derived from their tasks.
- **Tasks:** descriptions, status, priority, assignee, due dates, details, filtering and sorting.
- **Kanban:** dnd-kit drag and drop with keyboard support and status-select alternatives.
- **My Tasks:** current-user assignments across active projects, combined filters and overdue indicators.
- **Settings:** profile editing, workspace preferences, default task view, light/dark themes, JSON backup import/export and confirmed demo reset.
- **Persistence:** validated, versioned localStorage data with recovery for corrupt snapshots and storage failures.
- **Shared UI:** responsive navigation, reusable forms and dialogs, empty states, loading feedback and route-error recovery.

## Tech stack

| Technology | Purpose |
| --- | --- |
| React + TypeScript | Components and typed domain models |
| Vite | Development server and production bundling |
| Tailwind CSS + locally owned shadcn/ui foundations | Theme tokens, responsive styles and reusable UI primitives |
| Zustand | Shared state, domain actions and derived selectors |
| React Router | Nested routes, URL filters and navigation |
| dnd-kit | Pointer and keyboard Kanban interaction |
| Recharts | Task distribution graphics with readable data tables |
| Node.js test runner + Vite SSR | Store, workflow, rendered-route and integration checks |

## Run locally

Use **Node.js 22.12 or newer within the 22.x release line** and npm. `.nvmrc` selects Node 22; `package-lock.json` records the dependency tree.

```bash
# From the cloned TaskFlow repository
nvm install
nvm use
npm ci
npm run dev
```

If you do not use nvm, install Node 22.x directly and run the npm commands. Open the Local URL printed by Vite, normally `http://localhost:5173`.

No environment variables, API keys, backend or database are required.

| Command | Purpose |
| --- | --- |
| `npm run dev` | Start the development server |
| `npm test` | Run every automated test suite |
| `npm run typecheck` | Check TypeScript |
| `npm run build` | Check TypeScript and generate `dist/` |
| `npm run check:production` | Validate built HTML, assets, favicon and code splitting |
| `npm run verify` | Run all tests, build and production artifact checks |
| `npm run preview` | Serve the production build locally for inspection |

`vite preview` is a local verification server. Deploy the generated static files through a hosting platform for production. [Vite deployment guide](https://vite.dev/guide/static-deploy.html).

## Architecture

```mermaid
flowchart LR
    Routes[React Router pages] --> Components[Reusable feature and UI components]
    Components --> Actions[Validated Zustand actions]
    Actions --> State[Normalized workspace state]
    State --> Selectors[Derived filters, progress and statistics]
    Selectors --> Components
    Actions --> Persistence[Versioned localStorage snapshot]
    Persistence -->|Validated restore| State
```

Projects, tasks, users and activities are stored by ID. Actions validate relationships and update related state together. Selectors calculate progress and counts rather than storing duplicate totals. Shared facts live in Zustand, form drafts stay local, and navigation/filter choices live in the URL.

```text
TaskFlow/
├── .github/workflows/     # GitHub test/build workflow
├── docs/                 # Planning, implementation and deployment guides
├── public/               # Static favicon
├── scripts/              # Automated tests and artifact checks
├── src/
│   ├── app/              # Router, app entry and lazy loading
│   ├── components/       # Shared layout, feedback and UI primitives
│   ├── data/             # Fictional demo workspace
│   ├── features/         # Projects, tasks, dashboard, My Tasks and Settings
│   ├── hooks/            # Shared React hooks
│   ├── lib/              # Validation, dates, themes and utilities
│   ├── pages/            # Routed page components
│   ├── services/         # Persistence and backup download
│   ├── store/            # Zustand actions, selectors and provider
│   └── types/            # Domain models
├── index.html
├── package-lock.json
├── vercel.json
└── vite.config.ts
```

## Deploy to Vercel

Source: [akanksha15sharma/TaskFlow](https://github.com/akanksha15sharma/TaskFlow), production branch `main`. **Live deployment pending:** Vercel account connection is required before a production URL can be added and verified.

The repository includes the Vite preset, `npm ci`, `npm run build`, `dist` output and a client-side routing fallback in `vercel.json`. The rewrite follows [Vercel's Vite SPA guidance](https://vercel.com/docs/frameworks/frontend/vite).

1. Run `npm run verify`.
2. Commit the source and lockfile to a GitHub repository.
3. Import that repository into Vercel with the TaskFlow repository root selected.
4. Confirm Vite, Node 22.x, build command `npm run build` and output directory `dist`.
5. Deploy and test direct links and refreshes on `/dashboard`, `/my-tasks`, `/settings` and a real project/task route.

```mermaid
flowchart LR
    Edit[Edit and test locally] --> Verify[npm run verify]
    Verify --> Commit[Commit and push to GitHub]
    Commit --> CI[GitHub Actions: install, tests and build]
    Commit --> Vercel[Vercel: install and production build]
    Vercel --> CDN[Serve dist over HTTPS]
    CDN --> SPA[Deep links return index.html]
    SPA --> Router[React Router renders the page]
```

CI and Vercel deployments run independently by default. Keep `main` releasable and require passing CI before merging pull requests. See [deployment instructions](docs/deployment.md) for Git commands, Vercel settings, release checks and rollback.

## Data and project scope

TaskFlow is a **frontend-only personal workspace**. Demo users are local records, not authenticated accounts. Each browser/origin has its own data; there is no shared server synchronization. Use Settings to export a backup before changing domains or browsers. Imports replace the workspace after validation and confirmation and accept files up to 5 MB.

The static application shell includes description/share metadata and a matching SVG favicon. Page titles update during navigation. Social previews use shell metadata; there is no server-rendered metadata for individual tasks.

## Quality and documentation

Current local verification: **172 tests passed**, along with the TypeScript-checked production build and artifact checks.

Automated coverage includes domain CRUD, relationships, activity/progress, filtering, persistence recovery, forms, routes, chart output, drag sensors and deployment artifacts. See the [quality review](docs/quality-review.md) for evidence and the remaining native-browser checklist. The production preview was also checked in headless Chrome at 375, 768 and 1440 pixels across seven routes without page-level horizontal overflow. Live Vercel routing, native downloads and physical-device interaction remain unverified; see the deployment guide for the current account-connection blocker.

- [Documentation index](docs/README.md)
- [Development plan and wireframes](docs/taskflow-development-plan.md)
- [Setup and folder structure](docs/setup.md)
- [Data models, Zustand and persistence](docs/data-and-state.md)
- [Projects](docs/projects.md), [tasks](docs/tasks.md) and [Kanban](docs/kanban-dnd.md)
- [Dashboard](docs/dashboard.md), [My Tasks](docs/my-tasks.md) and [Settings](docs/settings.md)
- [Quality review and optimization](docs/quality-review.md)
- [GitHub and Vercel deployment](docs/deployment.md)
- [Git workflow and automatic commit/push policy](docs/git-workflow.md)
