# TaskFlow final architecture and completion review

Review date: 1 December 2026. The application remains a browser-local React frontend, with no backend, authentication service or database. All planned pages are implemented. New visitors create a personal profile and an empty workspace; saved version-one workspaces are preserved. Production bundles contain no seeded sample users or projects.

## Essential functionality

| Area | Current behavior |
| --- | --- |
| First visit | Validated profile/workspace setup; restore a backup instead; no automatic sample-data writes |
| Dashboard | Live statistics, responsive Recharts distributions and data tables, deadlines, project progress, activity and quick actions |
| Projects | Create/edit/delete, search, archive/restore, overview and task-derived progress |
| Project tasks | Shared forms, list/board, descriptions, status, priority, current-profile assignment defaults and optional dates |
| Kanban | Pointer and keyboard movement, status-select alternative, invalid/stale drop rejection and persisted status updates |
| Task details | Read/edit/delete, current metadata, activity and parent-project navigation |
| My Tasks | Current-profile tasks across active projects; search, combined filters, sort, overdue flags, creation and quick status updates |
| Settings | Current/saved profile editing, preferences, theme, default view, export/import and confirmed clearing |
| Recovery | Empty and missing-record states, route errors, lazy-load recovery, protected corrupt data, storage failure warnings and save retry |
| Production | Vercel SPA rewrite, metadata/favicon, TypeScript build, separate dashboard chunk and artifact checks |

Search input placeholders are ordinary input hints. Optional descriptions and empty lists have intentional empty-state text; they are not unfinished pages. Features such as server accounts, real-time collaboration and file uploads are outside the frontend project scope.

## Issues fixed in this review

1. **Asynchronous import could become stale.** A selected file could finish reading after a profile edit, workspace clear or another replacement. `prepareWorkspaceImport` captures the starting data reference, validates size and contents, and rejects the candidate if the current workspace has changed. No state/storage writes occur while preparing a candidate; confirmation remains a separate store action.
2. **Clear and import could overlap.** Settings now disables Clear while an import is reading or awaiting confirmation, and disables file selection during the clear confirmation. The request token still ignores results after unmount. The underlying stale-data guard also protects calls outside the UI.
3. **Empty Kanban columns implied a search failure.** Columns now say “No tasks in this column.” The page-level result area still distinguishes no tasks from unmatched filters and offers Clear filters when appropriate.

No extra dependencies or persisted schema fields were introduced.

## System architecture

```mermaid
flowchart TD
    Build[Vite and TypeScript build] --> Static[Static HTML, CSS, JS and favicon]
    Static --> Browser[Browser runtime]
    Browser --> Router[React Router and AppShell]
    Router --> Setup[Onboarding gate]
    Router --> Pages[Dashboard, Projects, Tasks, My Tasks, Settings]
    Pages --> Shared[Shared forms, controls, dialogs and feedback]
    Shared --> Actions[Validated Zustand actions]
    Actions --> Facts[Normalized workspace facts]
    Facts --> Derived[Selectors for lists, statistics and progress]
    Derived --> Pages
    Actions --> Persistence[Versioned persistence service]
    Persistence --> Local[Browser localStorage]
    Local -->|Validated restore| Facts
    Facts --> Backup[JSON export]
    File[JSON import file] --> Import[Size, schema and stale-read validation]
    Import --> Confirm[Replacement confirmation]
    Confirm --> Actions
```

The dashboard and Recharts remain a separate lazy-loaded chunk. Feature components reuse task/project forms rather than maintaining separate CRUD implementations. Zustand contains facts and actions; React owns form/modal state; URLs hold view and filter choices. `useToday` refreshes deadline calculations at local midnight and on focus.

## Data relationships

```mermaid
erDiagram
    USER ||--o{ TASK : assigned_to
    USER ||--o{ ACTIVITY : acts_in
    USER ||--o| SETTINGS : current_profile
    PROJECT ||--o{ TASK : contains
    PROJECT ||--o{ ACTIVITY : has
    TASK o|--o{ ACTIVITY : optional_context
    USER {
        string id PK
        string name
        string initials
        string avatarColor
    }
    PROJECT {
        string id PK
        string name
        string targetDate
        string archivedAt
    }
    TASK {
        string id PK
        string projectId FK
        string assigneeId FK "nullable"
        string status
        string priority
        string dueDate "nullable"
    }
    ACTIVITY {
        string id PK
        string projectId FK
        string taskId FK "nullable"
        string actorId FK
    }
    SETTINGS {
        string currentUserId FK
        string workspaceName
        string theme
        string defaultTaskView
        boolean onboardingComplete
    }
```

These are browser data relationships. The workspace has one settings record; every task references an existing project and optionally a saved profile. Task-related activity must reference a task in the same project. Deleting a project removes its tasks/activity together. Referenced saved profiles cannot be removed; archive makes project tasks read-only and excludes them from active summaries and My Tasks.

## Main user workflow

```mermaid
flowchart TD
    Open[Open TaskFlow] --> Load[Read saved snapshot]
    Load -->|First visit| Setup[Create profile and workspace]
    Load -->|Valid existing work| Home[Dashboard]
    Load -->|Invalid or unreadable| Recovery[Preserve saved bytes and show recovery notice]
    Recovery --> Setup
    Setup --> Home
    Home --> Project[Create or open project]
    Project --> Tasks[List or Kanban tasks]
    Home --> Mine[My Tasks across active projects]
    Tasks --> Detail[Task details and shared editor]
    Mine --> Detail
    Detail --> Update[Update status or other fields]
    Update --> Home
    Home --> Settings[Settings and local backup controls]
    Settings --> Backup[Export or confirmed import]
    Settings --> Clear[Confirmed clear keeps current profile and preferences]
```

Localhost, Vercel previews and production are different storage origins. Backups transfer work between them. Completing setup in a protected recovery session can update in-memory data while preserving an invalid/unreadable saved snapshot; the notice makes that persistence limitation visible.

## Task update and persistence flow

```mermaid
sequenceDiagram
    actor User
    participant UI as Form, status select or Kanban
    participant Store as Zustand action
    participant Validator as Runtime validator
    participant Disk as localStorage
    participant Views as Derived views
    User->>UI: Save or move task
    UI->>Store: Existing task action
    Store->>Store: Check task, project and archive state
    Store->>Validator: Candidate task, timestamp and activity changes
    alt Invalid
        Validator-->>UI: Error, no data/storage changes
    else Valid
        Validator-->>Store: Normalized workspace
        alt Saved or retryable session
            Store->>Disk: Save complete versioned snapshot
            Disk-->>Store: Saved or unsaved result
        else Protected or temporary session
            Store->>Store: Retain storage protection
        end
        Store-->>Views: Publish workspace and persistence status
        Views-->>UI: Recompute progress, counts, activity and assignments
    end
```

Progress is `round(done / total × 100)`, with zero for an empty project. A status change updates one source of truth; the board, project overview, dashboard charts, My Tasks and activity derive from it. Storage failures retain working session data and show the existing recovery controls.

## Safe backup workflow

```mermaid
flowchart LR
    File[Select file] --> Lock[Mark import busy and disable Clear]
    Lock --> Check[Check size and capture current workspace]
    Check --> Read[Read and validate JSON]
    Read --> Same{Workspace unchanged?}
    Same -->|No| Retry[Show retry message and keep latest work]
    Same -->|Yes| Confirm[Show replacement confirmation]
    Confirm -->|Cancel| Keep[Discard candidate without writes]
    Confirm -->|Confirm| Replace[Revalidate and replace through store]
    Replace --> Save[Persist or report unsaved session]
```

The new helper is tested with deferred file reads, making changes during the read reproducible without relying on timing or a browser. The import UI reports busy state to its Settings parent; onboarding reuses the same component without requiring that parent callback.

## Testing and release evidence

Final verification on 1 December 2026: **all 194 tests passed**, plus TypeScript checking, the production build and artifact checks. The built HTML references three existing JS/CSS/favicon assets, the dashboard remains a separate chunk, source maps are absent, and the existing check rejects known sample-data strings in production bundles. Documentation links, code fences and `git diff --check` also pass.

The baseline passed 184 tests, TypeScript, the build and production checks. This review adds nine completion/import tests and one Kanban empty-column test. Run:

```bash
npm run test:completion
npm run test:kanban-ui
npm run verify
```

The new tests cover non-mutating preparation/confirmation, size preflight, malformed versions/references, unreadable files, stale reads after profile/clear/replacement changes, import locking, neutral empty-column copy, and an integrated personal placement workflow through progress/activity/archive/backup/clear/reload/deletion.

These automated checks use actual actions/selectors, shared submission helpers and rendered React output. Deferred-read tests exercise the production import helper. Mounted browser focus, native file-dialog behavior and the new control interlock still need current-build browser checks. A fresh `npm run preview -- --host 127.0.0.1` attempt failed with `listen EPERM` on port 4173; no server remains running. Previous browser evidence/screenshots in [personal-workspace.md](personal-workspace.md) apply to the earlier verified build and are retained with that provenance.

## Git and deployment blockers

Existing `main` history starts this review at `7d23ff7`, tracking the configured `origin/main`. No commits are rewritten. A normal stage/commit/push attempt was made after the focused checks, but staging failed:

```text
Unable to create .../.git/index.lock: Read-only file system
```

The normal SSH remote check also failed before authentication:

```text
Bad owner or permissions on /etc/ssh/ssh_config.d/20-systemd-ssh-proxy.conf
```

These are environment blockers; they were not bypassed. Source, tests and this review documentation therefore remain uncommitted/unpushed in the working tree. The existing Vercel site is documented in the deployment guide, but this revision has not been deployed or verified live. Production source configuration and artifact checks can still run locally. Git metadata must be writable and system SSH configuration must be repaired in the execution environment before the authorized commit/push workflow can complete.
