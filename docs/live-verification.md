# Production verification — 29 November 2026

**Historical release evidence:** the routes and sample records below describe the earlier release. [Personal onboarding](personal-workspace.md) now starts fresh workspaces empty. Screenshot files have been refreshed from the newer local production build, so they no longer depict this original capture. Preserve existing records; new workspaces do not contain these historical IDs.

**Application:** [TaskFlow on Vercel](https://taskflow-iota-two-78.vercel.app)
**Source:** [akanksha15sharma/TaskFlow](https://github.com/akanksha15sharma/TaskFlow), `main`

Checks ran against the real HTTPS deployment in isolated headless Chrome 148.0.7778.215 using Playwright. Browser contexts had their own localStorage; disposable test projects/tasks were created through the UI. No existing user's browser data or shared backend was modified. Browser tooling was installed under `/tmp`; application dependencies were unchanged.

## Routes and production assets

All **24 direct URLs** below returned HTTP 200 and rendered the expected page. `/` also redirected in the browser to `/dashboard`. Full browser navigation and reloads exercised the production SPA fallback.

| Coverage | Paths |
| --- | --- |
| Main pages | `/dashboard`, `/projects`, `/my-tasks`, `/settings` |
| Project overview and tasks | `/projects/{id}` and `/projects/{id}/tasks` for `project-placement`, `project-interviews`, `project-archive` |
| Every seeded task | `/tasks/{id}` for `task-resume`, `task-portfolio`, `task-application`, `task-arrays`, `task-mock`, `task-sql`, `task-notes`, `task-old`, `task-old-done` |
| Missing records | `/projects/missing`, `/projects/missing/tasks`, `/tasks/missing` |
| Unknown routes | `/unknown-route`, `/projects/project-placement/unknown` |

Project/task paths also worked with newly generated UUIDs. Deleted task URLs displayed Task not found. Archived projects rendered their retained records in read-only mode. Unknown URLs intentionally return the SPA HTML with HTTP 200 and show the client's Page not found screen.

The live HTML and its three referenced entry assets matched the local production build **byte for byte**:

| Asset | Production content type |
| --- | --- |
| `/assets/index-erElRa4l.js` | `application/javascript` |
| `/assets/index-DssmnGKf.css` | `text/css` |
| `/favicon.svg` | `image/svg+xml` |

The dashboard chart chunk loaded successfully. HTTPS and Vercel response headers were observed. Source configuration specifies Vite, Node 22, `npm ci`, `npm run build`, `dist`, and the SPA rewrite; account-level Vercel settings/build logs were not accessed. No remote CI result is inferred from a passing local command.

## Responsive and visual checks

The following eight route variants were measured at **320, 375, 768, 1024 and 1440 px**, in **both light and dark themes**: Dashboard, Projects, My Tasks, Settings, project overview, project Kanban board, task details and unknown-route recovery. This is 80 route/theme/viewport combinations. Each rendered without document-wide horizontal overflow. Kanban intentionally retains horizontal scrolling inside its labeled board region on narrow screens.

Both dashboard SVG charts retained nonzero measured dimensions at every tested width/theme. The mobile drawer opened, followed its Dashboard link and closed after navigation. Dark mode changed computed colors and restored correctly after a full reload.

Production captures use a separate fresh demo workspace, with no verification project or task:

| Capture | Viewport | Image |
| --- | --- | --- |
| Dashboard, light | 1440 × 1000 | [Desktop dashboard](screenshots/dashboard-desktop.png) |
| Kanban board | 1440 × 1000 | [Desktop Kanban](screenshots/kanban-desktop.png) |
| Dashboard, dark | 1440 × 1000 | [Dark dashboard](screenshots/dashboard-dark.png) |
| Dashboard, mobile | 375 × 812 | [Mobile dashboard](screenshots/dashboard-mobile.png) |

Images capture the full page, so image height can exceed viewport height. The README embeds these same production screenshots.

## Live functionality results

| Workflow | Verified result |
| --- | --- |
| Project create/read | Name/description submitted through the native dialog; correct UUID overview and saved record |
| Project update | Updated name displayed and survived full reload |
| Validation and search | Empty project name produced an error and focused the invalid field; search and Clear search filtered/restored cards |
| Archive/restore | Archive persisted, removed mutation controls/drag handles, and restore made the project editable |
| Task create/read/update | Title, description, priority and assignee saved through the UI; edited title survived reload |
| My Tasks | Newly assigned task appeared for the current user |
| Pointer Kanban | Actual mouse press/move/release moved a task to In Progress |
| Keyboard Kanban | Space, Right, Space moved the task to Done; saved status survived reload |
| Drag cancellation | Space, Left, Escape preserved the previous task status |
| Touch Kanban | Native Chrome touch events moved a demo task to In Progress; status survived reload |
| Status alternative | Task status select updated the same persisted record |
| Charts | Both SVG charts rendered; status/priority table counts matched active-project tasks; donut segment hover displayed a tooltip |
| Themes | Light/dark computed background colors differed; dark class and preference restored on reload |
| Task deletion | Cancel preserved the task; confirmed deletion removed it and its detail URL showed recovery |
| Project deletion | Confirmed deletion removed the record and related activity; absence survived reload |
| Profile/preferences | Edited display/workspace names and default board view survived reload; default view applied without a URL view parameter |
| Export/import | Real JSON download matched the saved workspace; confirmed import restored the same snapshot |
| Invalid import | Malformed JSON showed an error and preserved the workspace |
| Reset | Cancel preserved all data; confirmed reset restored demo tasks/preferences and survived reload |
| Runtime errors | No application page exceptions or console errors during the completed core workflow run |

No application defect was reproduced in these checks, so no speculative application-code fix was made. Changes for this release update the live URL, production screenshots and documentation, replacing stale deployment/browser-blocker statements.

## Application workflow

```mermaid
flowchart TD
    Visit[Open live TaskFlow route] --> Load[Load SPA and validate saved workspace]
    Load -->|First visit| Demo[Seed fictional demo workspace]
    Load -->|Valid snapshot| Restore[Restore local workspace]
    Demo --> View[Render route and derived counts]
    Restore --> View
    View --> Edit[Create or edit project or task]
    View --> Move[Pointer touch keyboard or status select]
    Edit --> Validate[Validate command and relationships]
    Move --> Validate
    Validate -->|Invalid| Error[Show feedback and preserve data]
    Validate -->|Valid| Update[Update Zustand entities and activity]
    Update --> Derived[Recalculate lists progress and charts]
    Update --> Save[Save versioned localStorage snapshot]
    Derived --> View
    Save --> Reload[Reload or revisit this origin]
    Reload --> Load
```

```mermaid
sequenceDiagram
    actor User
    participant UI as TaskFlow UI
    participant Store as Validated workspace actions
    participant Storage as Origin localStorage
    User->>UI: Choose delete, import or reset
    UI-->>User: Show confirmation dialog
    alt Cancel
        User->>UI: Cancel
        UI-->>User: Existing workspace retained
    else Confirm
        User->>UI: Confirm operation
        UI->>Store: Apply validated operation
        Store->>Storage: Persist complete versioned workspace
        Store-->>UI: Refresh entities, progress and feedback
        User->>UI: Reload
        UI->>Storage: Read and validate snapshot
        Storage-->>UI: Restore saved result
    end
```

The [deployment guide](deployment.md) contains the GitHub → CI/Vercel → HTTPS workflow, SPA deep-link sequence, production settings and rollback process.

## Automated verification

`npm run verify` passed: **172 tests across 13 suites, zero failures**, followed by TypeScript checking, a Vite production build and production artifact checks. It used the existing lockfile-aligned installed dependency tree; a fresh `npm ci` and a GitHub-hosted CI run were not performed in this session. No production source maps were emitted, and the dashboard remained code split.

Browser checks supplemented these tests with real mounted UI, layout measurements, storage reloads, native mouse/keyboard/touch events and actual downloads. Screenshots are release evidence, not an automated visual-diff baseline.

## Limits and repeat procedure

Coverage is Chromium on one machine with emulated viewport sizes and native browser touch events. Physical phones, Safari/Firefox, screen-reader output, every zoom/OS combination, exhaustive contrast auditing and storage-quota/device-specific failures are not certified by this run. Existing regression suites cover additional domain and storage-error behavior.

To repeat, use a fresh browser profile on the live URL, follow the route table and workflow results above, and compare chart table totals with the active project tasks. Reload after edits, moves, themes and settings changes. Use disposable data for confirmations and a fresh demo context for screenshots. Run `npm run verify`, review the changed files, commit and push to `origin/main`, then verify GitHub history and clean status. If application code changes, wait for the matching Vercel deployment and repeat affected checks on the stable production URL.
