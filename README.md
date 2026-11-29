# TaskFlow

**A responsive project and task manager built for placement preparation.**

**[Open TaskFlow live](https://taskflow-iota-two-78.vercel.app)** · [Live verification report](docs/live-verification.md)

TaskFlow brings project progress, Kanban boards, personal assignments and workspace activity into one frontend application. It is a portfolio project designed to make React architecture, TypeScript models and state management easy to demonstrate in interviews.

## Features

- **Dashboard:** live statistics, Recharts task distributions, project progress, upcoming deadlines, recent activity and quick actions.
- **Projects:** create, edit, search, archive, restore and delete projects with progress derived from their tasks.
- **Tasks:** descriptions, status, priority, assignee, due dates, details, filtering and sorting.
- **Kanban:** dnd-kit drag and drop with keyboard support and status-select alternatives.
- **My Tasks:** current-user assignments across active projects, combined filters and overdue indicators.
- **Settings:** profile editing, workspace preferences, default task view, light/dark themes, JSON backup import/export and confirmed demo reset.
- **Persistence:** validated, versioned localStorage data with recovery for corrupt snapshots and storage failures.
- **Shared UI:** responsive navigation with a live workspace profile and settings shortcut, reusable forms and dialogs, empty states, loading feedback and route-error recovery.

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

Production: **https://taskflow-iota-two-78.vercel.app**. Source: [akanksha15sharma/TaskFlow](https://github.com/akanksha15sharma/TaskFlow), branch `main`.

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

## Screenshots

Captured from the live Vercel deployment with a fresh demo workspace. Desktop screenshots use a 1440 px viewport; mobile uses 375 px. All images link to the full-size capture.

### Dashboard

[![TaskFlow dashboard with project statistics, status and priority charts](docs/screenshots/dashboard-desktop.png)](docs/screenshots/dashboard-desktop.png)

### Kanban board

[![TaskFlow project Kanban board with To Do, In Progress and Done columns](docs/screenshots/kanban-desktop.png)](docs/screenshots/kanban-desktop.png)

### Dark theme

[![TaskFlow dashboard in dark theme](docs/screenshots/dashboard-dark.png)](docs/screenshots/dashboard-dark.png)

### Mobile

[![TaskFlow dashboard at a 375 pixel mobile viewport](docs/screenshots/dashboard-mobile.png)](docs/screenshots/dashboard-mobile.png)

## Data and project scope

TaskFlow is a **frontend-only personal workspace**. Demo users are local records, not authenticated accounts. Each browser/origin has its own data; there is no shared server synchronization. Use Settings to export a backup before changing domains or browsers. Imports replace the workspace after validation and confirmation and accept files up to 5 MB.

The static application shell includes description/share metadata and a matching SVG favicon. Page titles update during navigation. Social previews use shell metadata; there is no server-rendered metadata for individual tasks.

## Quality and documentation

Current local verification: **174 tests passed**, along with the TypeScript-checked production build and artifact checks.

Automated coverage includes domain CRUD, relationships, activity/progress, filtering, persistence recovery, forms, routes, chart output, drag sensors and deployment artifacts. See the [quality review](docs/quality-review.md) for evidence and the remaining native-browser checklist. Live browser verification covers direct routes, responsive layouts in both themes, project/task CRUD, Kanban pointer and keyboard moves, chart counts/tooltips, JSON backups and localStorage reloads. See the [live verification report](docs/live-verification.md) for exact coverage and remaining device/accessibility limits.

- [Documentation index](docs/README.md)
- [Development plan and wireframes](docs/taskflow-development-plan.md)
- [Setup and folder structure](docs/setup.md)
- [Data models, Zustand and persistence](docs/data-and-state.md)
- [Projects](docs/projects.md), [tasks](docs/tasks.md) and [Kanban](docs/kanban-dnd.md)
- [Dashboard](docs/dashboard.md), [My Tasks](docs/my-tasks.md) and [Settings](docs/settings.md)
- [Workspace profile and update workflow](docs/workspace-profile.md)
- [Quality review and optimization](docs/quality-review.md)
- [GitHub and Vercel deployment](docs/deployment.md)
- [Git workflow and automatic commit/push policy](docs/git-workflow.md)
