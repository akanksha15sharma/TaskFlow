# TaskFlow

**A personal workspace for projects, tasks and progress, saved in your browser.**

**[Open TaskFlow](https://taskflow-iota-two-78.vercel.app)** · [Personal workspace guide](docs/personal-workspace.md)

Set up your own profile and workspace, then add the work you want to organize. New workspaces start empty: TaskFlow does not preload sample people, projects, tasks or activity. No sign-up, backend, environment variables or database are required.

## Features

- **First-time setup:** enter your name, workspace name and avatar color, or restore an existing JSON backup.
- **Dashboard:** real project/task totals, progress, status and priority charts, deadlines, activity and working quick actions.
- **Projects:** create, edit, search, archive, restore and delete projects; progress comes from their actual tasks.
- **Tasks:** descriptions, status, priority, due dates, details, filtering and sorting. New task forms default to your own profile; Unassigned remains available.
- **Kanban:** pointer and keyboard drag-and-drop, cancellation, and status-select alternatives.
- **My Tasks:** create tasks directly, see your assignments across active projects, and filter/sort your work.
- **Settings:** edit your profile and preferences, switch themes, export/import backups, and explicitly clear work while keeping your current profile/preferences.
- **Responsive navigation:** desktop sidebar and mobile drawer with your live workspace profile and settings shortcut.
- **Persistence and recovery:** validated versioned localStorage snapshots, storage-failure notices, retry/recovery controls and confirmation before destructive actions.

## Getting started

1. Open TaskFlow and complete **Set up your workspace**, or expand **Restore a backup instead**.
2. Choose **New project** on the dashboard or **Create your first project** in Projects.
3. Add tasks from a project's Tasks tab, the dashboard, or My Tasks. New tasks are assigned to you by default.
4. Update statuses, use the Kanban board, and track your own progress in the dashboard.
5. Export a JSON backup in Settings to keep a copy or move to another browser/device.

```mermaid
flowchart LR
    Open[Open TaskFlow] --> Saved{Valid saved workspace?}
    Saved -->|Yes| Work[Open your existing work]
    Saved -->|No| Choice{Create or restore?}
    Choice -->|Create| Setup[Enter profile and workspace]
    Choice -->|Backup| Restore[Validate and confirm backup import]
    Restore --> Work
    Setup --> Empty[Start with an empty personal workspace]
    Empty --> Project[Create your first project]
    Project --> Tasks[Add your own tasks]
    Tasks --> Progress[Track status progress and deadlines]
    Progress --> Backup[Export a backup in Settings]
    Work --> Progress
```

See the [personal workspace guide](docs/personal-workspace.md) for the complete onboarding, compatibility, recovery and data-flow diagrams.

## Your data

TaskFlow is a **frontend-only personal workspace**. A profile is a local record, not an authenticated account. There is no server synchronization or real-time collaboration. Each browser and hostname has separate localStorage; clearing browser storage can remove your work. Backups are the transfer/recovery path and imports replace the workspace only after validation and confirmation.

Existing version-one workspaces and backups remain supported. Their projects, tasks, saved profiles, assignments and activity are preserved rather than automatically deleted or renamed. Settings lets you rename old saved profiles or remove unused ones; referenced profiles are protected. **Clear workspace** is an explicit, confirmed operation that removes projects, tasks, activity and other profiles while retaining the current profile and workspace preferences. It never restores sample data.

## Screenshots

Captured from the current local production build in an isolated browser. The first two show a fresh visit and an empty workspace. The remaining captures show records created through the UI for verification; these records are **not** preloaded by TaskFlow.

### First-time setup

[![TaskFlow personal workspace setup](docs/screenshots/onboarding.png)](docs/screenshots/onboarding.png)

### Empty workspace

[![A newly configured TaskFlow workspace with zero projects and tasks](docs/screenshots/empty-dashboard.png)](docs/screenshots/empty-dashboard.png)

<details>
<summary>Dashboard, Kanban, dark theme and mobile screenshots with user-created records</summary>

[![Dashboard with user-created projects and tasks](docs/screenshots/dashboard-desktop.png)](docs/screenshots/dashboard-desktop.png)

[![Kanban board for user-created work](docs/screenshots/kanban-desktop.png)](docs/screenshots/kanban-desktop.png)

[![Personal workspace dashboard in dark theme](docs/screenshots/dashboard-dark.png)](docs/screenshots/dashboard-dark.png)

[![Personal workspace dashboard on mobile](docs/screenshots/dashboard-mobile.png)](docs/screenshots/dashboard-mobile.png)

</details>

## Run locally

Use **Node.js 22.12 or newer within the 22.x release line** and npm. `.nvmrc` selects Node 22; `package-lock.json` locks the dependency tree.

```bash
nvm install
nvm use
npm ci
npm run dev
```

Open the Local URL printed by Vite, normally `http://localhost:5173`. If you do not use nvm, install Node 22.x directly and run the npm commands. First-time setup works the same locally as on the deployed site.

| Command | Purpose |
| --- | --- |
| `npm run dev` | Start development server |
| `npm test` | Run all automated suites, including onboarding and legacy compatibility |
| `npm run typecheck` | Check TypeScript |
| `npm run build` | Check TypeScript and create `dist/` |
| `npm run check:production` | Validate assets, code splitting and absence of sample data in bundles |
| `npm run verify` | Run every test, build and production artifact check |
| `npm run preview` | Inspect the production build locally |

## Architecture

React and TypeScript provide the UI, Zustand owns workspace state, React Router handles routes, Tailwind supplies theme-aware styles, dnd-kit handles Kanban interaction, and Recharts renders charts backed by readable data tables.

```mermaid
flowchart LR
    UI[Onboarding pages and dialogs] --> Actions[Validated Zustand actions]
    Actions --> State[Profiles projects tasks and activity]
    State --> Selectors[Derived filters counts and progress]
    Selectors --> UI
    Actions --> Storage[Versioned localStorage snapshot]
    Storage --> Validate[Validate on reload or confirmed import]
    Validate --> State
```

```text
TaskFlow/
├── .github/workflows/       # GitHub verification
├── docs/                    # Guides, diagrams and screenshots
├── public/                  # Static favicon
├── scripts/
│   ├── fixtures/            # Explicit historical data for regression tests only
│   └── test-*.mjs           # Automated suites
├── src/
│   ├── app/                 # Router and app entry
│   ├── components/          # Layout, empty states, feedback and UI primitives
│   ├── data/                # Empty, pending personal workspace
│   ├── features/            # Onboarding, projects, tasks, dashboard and Settings
│   ├── hooks/               # Shared hooks
│   ├── lib/                 # Validation, dates, themes and utilities
│   ├── pages/               # Routed pages
│   ├── services/            # Persistence and backup download
│   ├── store/               # Zustand actions and selectors
│   └── types/               # Domain models
└── vercel.json              # Vite build and SPA routing configuration
```

## Deploy to Vercel

The connected repository is [akanksha15sharma/TaskFlow](https://github.com/akanksha15sharma/TaskFlow), branch `main`. Vercel configuration uses Vite, Node 22.x, `npm ci`, `npm run build`, `dist`, and an SPA fallback to `/index.html`.

```mermaid
flowchart LR
    Change[Complete a change] --> Verify[npm run verify]
    Verify --> Push[Commit and push to GitHub main]
    Push --> CI[GitHub Actions tests and build]
    Push --> Vercel[Vercel Git integration builds dist]
    Vercel --> HTTPS[Production HTTPS site]
    HTTPS --> Smoke[Verify affected routes and workflows]
```

CI and Vercel run independently. Confirm a Ready deployment for the pushed revision before considering it released. See the [deployment guide](docs/deployment.md) for production settings, SPA routing, verification and rollback.

## Quality and documentation

Current automated verification (1 December 2026): **194 tests passed**, plus TypeScript, the production build and artifact checks. Historical sample data lives only in explicit test fixtures; production artifact checks reject known sample people, project IDs and obsolete demo labels.

The latest completion review adds stale-import protection and clear/import locking; its mounted browser checks remain blocked by localhost restrictions. The earlier browser verification of the personal-workspace build covers setup/validation, empty pages in both themes at phone/tablet/desktop widths, creation through My Tasks, assignment defaults, Kanban moves, charts, backups, legacy preservation, storage failures and confirmed clearing. Details and limits are recorded in the [personal workspace guide](docs/personal-workspace.md). Physical-device and exhaustive cross-browser/accessibility audits remain separate.

- [Final architecture, completion review and release blockers](docs/final-architecture.md)
- [Documentation index](docs/README.md)
- [Personal workspace, onboarding and compatibility](docs/personal-workspace.md)
- [Data, state and persistence](docs/data-and-state.md)
- [Workspace profile](docs/workspace-profile.md)
- [Projects](docs/projects.md), [tasks](docs/tasks.md), [Kanban](docs/kanban-dnd.md) and [My Tasks](docs/my-tasks.md)
- [Dashboard](docs/dashboard.md) and [Settings](docs/settings.md)
- [Quality review](docs/quality-review.md) and [historical production verification](docs/live-verification.md)
- [Deployment](docs/deployment.md) and [Git workflow](docs/git-workflow.md)
