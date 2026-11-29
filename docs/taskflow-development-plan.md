# TaskFlow development plan

Status: tooling, shell, data/persistence, Projects, tasks, Kanban, and the live Recharts dashboard are implemented. See [Dashboard](dashboard.md) for chart components, tests, and remaining browser-verification limits. [My Tasks](my-tasks.md) is implemented; [Settings](settings.md) is also implemented. See [Tasks](tasks.md), [Projects](projects.md), and [data and state](data-and-state.md) for their completed increments.

## 1. Purpose and boundaries

TaskFlow is a responsive project management application for a placement portfolio. A user can organize projects, assign tasks to sample teammates, track deadlines, and inspect progress. The implementation should be small enough to explain in an interview while demonstrating sound component design, typed data, state management, persistence, accessibility, and testing.

The first release is a single-user frontend application. Data is stored in the current browser. Sample teammates are assignment options, not authenticated collaborators. The interface must make this demo scope clear. There is no backend, real authentication, cross-device synchronization, email delivery, or real-time collaboration.

### Functional requirements

| Area | Required behavior |
| --- | --- |
| Projects | Create, read, edit, archive, restore, and delete projects |
| Tasks | Create, read, edit, delete, assign, and change status |
| Organization | Three statuses: To Do, In Progress, Done; three priorities: Low, Medium, High |
| Discovery | Task title search; project, status, priority, assignee filters; due-date and creation-date sorting |
| Workspace | Project overview plus list and Kanban views of the same tasks |
| Dashboard | Active projects, open/completed/overdue task counts, upcoming deadlines, recent activity |
| My Tasks | Tasks assigned to the current user within active projects |
| Settings | Edit profile, workspace preferences, default task view, light/dark theme, JSON export/import, and confirmed demo reset |
| Persistence | Restore saved data after reload; handle unavailable or invalid storage |
| Safety of edits | Validate forms; confirm deletion and demo reset; explain project deletion consequences |

### Quality requirements

- Responsive from narrow mobile screens to desktop; no page-wide accidental overflow.
- Semantic controls, visible focus, labeled inputs, keyboard navigation, and accessible dialogs.
- Status and priority always have text labels, not color alone.
- Derived totals remain consistent across pages.
- Empty, no-results, invalid-route, validation-error, and persistence-error states are intentional.
- No artificial loading delay for local operations; show initialization feedback only when needed.
- Production build, type checking, linting, and focused behavior tests pass before release.

### Later enhancements

Drag and drop, subtasks, attachments, comments, calendar views, custom statuses, and advanced reporting follow the core release. Real accounts and shared workspaces require a separate backend design. Status selectors remain available if drag and drop is added.

## 2. Technology decisions

| Technology | Responsibility | Interview explanation |
| --- | --- | --- |
| React | Pages and reusable components | Declarative UI composed from focused components |
| TypeScript | Domain and component types | Explicit relationships and valid status/priority values |
| Vite | Development tooling and production build | Straightforward setup for a client-rendered application |
| Tailwind CSS | Responsive styling and design tokens | Consistent spacing, layout, and theme usage |
| shadcn/ui | Selected UI primitives owned in the repository | Accessible foundations that can be styled and reviewed locally |
| Zustand | Shared domain state and actions | Small store API with selective subscriptions |
| React Router | URLs, navigation, nested layout | Direct links and native browser navigation |
| Browser localStorage | Local persistence | Appropriate for a single-browser demo |
| Vitest and React Testing Library | Targeted automated checks | Verify business rules and user-visible outcomes |
| ESLint | Static checks | Catch common mistakes consistently |

Use Tailwind and shadcn/ui instead of the earlier CSS Modules proposal. Use Zustand instead of Context plus a reducer. Avoid maintaining two competing global state systems. Select compatible stable package versions during implementation, then commit the lockfile.

The official [shadcn/ui Vite guide](https://ui.shadcn.com/docs/installation/vite) documents its Vite and Tailwind integration. Zustand's [persist documentation](https://zustand.docs.pmnd.rs/reference/middlewares/persist) describes selective persistence, versioning, and migration options. These are design references, not installation instructions to execute yet.

## 3. System architecture

```mermaid
flowchart TB
    User[User in browser] --> UI[React and TypeScript UI]
    Router[React Router] --> UI
    Design[Tailwind CSS and shadcn/ui] --> UI
    UI -->|Read selected data| Store[Zustand store]
    UI -->|Validated commands| Actions[Domain actions]
    Actions -->|Atomic updates| Store
    Store --> Selectors[Derived selectors]
    Selectors -->|Counts and filtered views| UI
    Store -->|Persist domain data| Storage[Versioned localStorage adapter]
    Storage -->|Validate and restore at startup| Store
    Seed[Demo dataset] -->|First visit only| Store
    Vite[Vite build tooling] -.->|Produces static assets| UI
```

Explain it as: React presents data, Zustand coordinates changes, selectors compute summaries, and a storage adapter preserves data. Vite is build tooling, not a running backend. No server or external API is required for the planned release.

## 4. User workflow

```mermaid
flowchart TD
    Open[Open TaskFlow] --> Saved{Saved data available?}
    Saved -->|No| Demo[Initialize demo data]
    Saved -->|Yes| Validate{Valid and compatible?}
    Validate -->|Yes| Restore[Restore workspace]
    Validate -->|No| Recover[Show recovery choices]
    Recover -->|User confirms reset| Demo
    Recover -->|Continue without saving| Session[Start temporary demo session]
    Demo --> Dashboard[View dashboard]
    Restore --> Dashboard
    Session --> Dashboard
    Dashboard --> Projects[Open Projects]
    Projects --> Create[Create or select a project]
    Create --> Task[Add or edit a task]
    Task --> Valid{Form valid?}
    Valid -->|No| Errors[Show field errors]
    Errors --> Task
    Valid -->|Yes| Save[Save task]
    Save --> Work[Review list or board]
    Work --> Status[Change task status]
    Status --> Progress[Update progress and dashboard]
    Dashboard --> Mine[Open My Tasks]
    Mine --> Filter[Filter by status or priority]
    Filter --> Task
```

Additional flows: archive a project to remove it from active work, restore it to resume editing, and confirm deletion to remove it permanently. A temporary session must not overwrite unreadable saved data.

## 5. Use case diagram

Mermaid flowcharts are used as a use-case-style diagram because Mermaid does not provide native UML use case syntax. The boundary below groups application capabilities; arrows show what the user can initiate.

```mermaid
flowchart LR
    Actor[Single demo user]
    subgraph TaskFlow[TaskFlow application]
        UC1([View dashboard])
        UC2([Create and edit projects])
        UC3([Archive and restore projects])
        UC4([Create and edit tasks])
        UC5([Assign tasks to sample users])
        UC6([Change task status])
        UC7([Search and filter work])
        UC8([View My Tasks])
        UC9([Delete task or project])
        UC10([Change profile and theme])
        UC11([Reset demo data])
    end
    Actor --> UC1
    Actor --> UC2
    Actor --> UC3
    Actor --> UC4
    Actor --> UC5
    Actor --> UC6
    Actor --> UC7
    Actor --> UC8
    Actor --> UC9
    Actor --> UC10
    Actor --> UC11
```

Sample teammates are data records, so they are not separate actors. Delete and reset use cases require confirmation; archive does not destroy data.

## 6. Pages and routes

| Page | Route | Responsibility |
| --- | --- | --- |
| Root | `/` | Redirect to dashboard |
| Dashboard | `/dashboard` | Work summaries, deadlines, recent activity |
| Projects | `/projects` | Project cards, name search, active/archived filter |
| Project overview | `/projects/:projectId` | Description, progress, counts, target date |
| Project tasks | `/projects/:projectId/tasks` | List/board toggle, filters, creation |
| Task details | `/tasks/:taskId` | Read/edit task and inspect activity |
| My Tasks | `/my-tasks` | Current user's active-project tasks |
| Settings | `/settings` | Profile, theme, demo reset |
| Not found | Unmatched path or unknown entity ID | Explanation and useful return link |

Task details use a real route for direct linking. Short create/edit forms use dialogs. Search, filters, sorting, and task view mode belong in URL search parameters; entity IDs belong in path parameters.

### Page navigation and routing diagram

```mermaid
flowchart TD
    Root["/"] -->|Redirect| Dashboard["/dashboard"]
    Shell[Application shell and navigation] --> Dashboard
    Shell --> Projects["/projects"]
    Shell --> Mine["/my-tasks"]
    Shell --> Settings["/settings"]
    Projects --> Overview["/projects/:projectId"]
    Overview --> Tasks["/projects/:projectId/tasks"]
    Tasks --> Overview
    Tasks --> Detail["/tasks/:taskId"]
    Mine --> Detail
    Dashboard --> Detail
    Dashboard --> Overview
    Detail -->|Parent project link| Tasks
    Invalid[Unknown path or missing entity] --> Missing[Not found page]
    Missing --> Projects
```

The shell is shared layout rather than a separate URL. Browser Back returns naturally; the task's project link provides a deterministic destination when opening a direct link.

## 7. Data model and entity relationships

```mermaid
erDiagram
    USER o|--o{ TASK : "is assigned"
    USER ||--o{ ACTIVITY : performs
    USER ||--o| SETTINGS : "is current user for"
    PROJECT ||--o{ TASK : contains
    PROJECT ||--o{ ACTIVITY : records
    TASK o|--o{ ACTIVITY : "has optional task context"

    USER {
        string id PK
        string name
        string initials
        string avatarColor
    }
    PROJECT {
        string id PK
        string name
        string description
        string color
        string targetDate "nullable calendar date"
        string archivedAt "nullable timestamp"
        string createdAt
        string updatedAt
    }
    TASK {
        string id PK
        string projectId FK
        string assigneeId FK "nullable"
        string title
        string description
        string status
        string priority
        string dueDate "nullable calendar date"
        string createdAt
        string updatedAt
    }
    ACTIVITY {
        string id PK
        string projectId FK
        string taskId FK "nullable"
        string actorId FK
        string type
        string message
        string createdAt
    }
    SETTINGS {
        string currentUserId FK
        string theme
        string workspaceName
        string defaultTaskView
    }
```

These are logical relationships in browser data, not a database schema being deployed. Each task has one project and zero or one assignee. Each activity has one project, one actor, and optional task context. Exactly one settings record exists in a workspace; sample users need no settings record.

### Data rules

- IDs are stable generated strings. Store records in ID-keyed collections to simplify lookup and updates.
- Project name: trimmed, required, at most 80 characters. Task title: trimmed, required, at most 120 characters. Descriptions: at most 2,000 characters.
- Status values: `todo`, `in_progress`, `done`. Priority values: `low`, `medium`, `high`.
- Date-only fields use `YYYY-MM-DD`; audit timestamps use ISO timestamps. Compare due dates using the user's local calendar date to avoid UTC date shifts.
- No due date means no overdue classification. Due today is not overdue. Done tasks are never overdue.
- A task's project and optional assignee must exist. Activity project context must match its task's project.
- Progress is completed task count divided by total task count; an empty project shows 0% and “No tasks yet.” Never persist summary counters.
- Active dashboard metrics and My Tasks exclude archived projects. Archived projects remain readable and can be restored or deleted; task editing is disabled until restoration.
- Deleting a task removes its task-linked activity and adds a project-level deletion entry. Deleting a project removes its tasks and all project activity atomically.
- Moving tasks between projects remains outside the initial release. The data layer supports user deletion only when the user is neither current nor referenced by tasks/activity; no user-management UI is included.
- Update the current user's initials when their display name changes. Theme values are `light` or `dark`.

Dashboard definitions: open = To Do plus In Progress; completed = Done; overdue = unfinished and due before today. Upcoming deadlines show unfinished tasks due today or in the next seven days, sorted earliest first. Tasks without dates sort last; creation time breaks ties consistently. Refresh date-sensitive summaries on window focus and local date rollover.

## 8. Data flow and state management

```mermaid
flowchart TD
    Start[Application startup] --> Load[Read versioned storage]
    Load --> Check{Valid saved state?}
    Check -->|Yes| Hydrate[Hydrate Zustand store]
    Check -->|No data| Seed[Initialize demo state]
    Check -->|Invalid or incompatible| Recovery[Offer safe recovery]
    Seed --> Store[Zustand domain store]
    Hydrate --> Store
    Recovery -->|Confirmed reset or temporary mode| Store
    UI[React page or form] --> Input[Local form state]
    Input --> Validation{Input valid?}
    Validation -->|No| Error[Inline field errors]
    Error --> Input
    Validation -->|Yes| Action[Typed domain action]
    Action -->|Update entities and activity together| Store
    Store --> Select[Selectors and derived summaries]
    URL[URL search parameters] --> Select
    Select --> UI
    Store --> Persist[Persist selected serializable data]
    Persist --> Disk[localStorage]
    Persist -->|Write failure| Notice[Visible unsaved-changes notice]
    Notice --> UI
```

### State ownership

| State category | Location |
| --- | --- |
| Users, projects, tasks, activities | One Zustand domain store with typed actions |
| Current user and theme | Persisted settings in the store |
| Search, filters, sort, list/board view | URL search parameters |
| Form drafts, dialog visibility, temporary feedback | Local React state |
| Progress, counts, filtered tasks | Derived selectors; never persisted |
| Hydration/save error state | Transient store or persistence status hook; never persisted |

Actions include create/update/archive/restore/delete project; create/update/delete task; change task status; update profile/theme; reset demo data. Components never modify entity collections directly. Actions recheck domain constraints, including archive restrictions and entity references, even when a form already validated its fields.

Subscribe components to the smallest useful data slice. Avoid unstable freshly allocated selector outputs unless memoized or compared appropriately. Start with one cohesive store, then split feature slices if its size justifies it.

### Persistence contract

- Use a unique storage key such as `taskflow.workspace` and a schema version.
- Persist only serializable domain data and settings; omit actions and temporary UI state. The implemented store uses an explicit validated storage adapter at its action boundary instead of automatic persist middleware, so unread or invalid saves cannot be overwritten by ordinary actions. See the data guide for this decision.
- Validate runtime data after reading: TypeScript types alone cannot validate saved JSON.
- Implement storage access through an adapter so read/write exceptions can be reported.
- Support known version migrations when schemas change; unknown future versions require recovery rather than silent overwrite.
- Do not start automatic persistence until validation/recovery is resolved. Preserve unreadable data unless the user confirms reset.
- If storage is blocked or full, permit in-memory work with a persistent notice and an explicit retry option. Never claim a failed save succeeded.
- This release supports one active editing tab. No multi-tab merge/conflict-resolution guarantee is made.

## 9. UI design and wireframes

See [main-page wireframes](taskflow-wireframes.md) for the concrete layouts.

Use a neutral background, indigo primary accent, readable system typography, restrained borders, and consistent spacing. Define semantic Tailwind/theme tokens for background, foreground, muted text, borders, primary actions, and destructive actions. Keep light and dark themes consistent across shadcn/ui components.

Use shadcn/ui Button, Input, Textarea, Select, Dialog, AlertDialog, Card, Badge, Tabs, and Sheet where appropriate. Add only components actually used. Dialog focus must move inside on open and return to its trigger on close. Long dialogs scroll internally; validation preserves entered values.

Project cards adapt from a grid to a single column. Task tables become compact cards on mobile. Kanban may scroll horizontally within its region; every card has a status selector. Navigation uses a sidebar on desktop and a Sheet on mobile.

## 10. Component hierarchy

```mermaid
flowchart TD
    App[App] --> Router[Router]
    App --> Feedback[Global feedback and storage notice]
    Router --> Shell[AppShell]
    Shell --> Nav[Sidebar or MobileNav]
    Shell --> Header[PageHeader]
    Shell --> Outlet[Route outlet]
    Outlet --> Dash[DashboardPage]
    Dash --> Stats[SummaryCards]
    Dash --> Deadlines[UpcomingTasks]
    Dash --> Recent[ActivityList]
    Outlet --> Projects[ProjectsPage]
    Projects --> Card[ProjectCard]
    Projects --> ProjectDialog[ProjectFormDialog]
    Outlet --> Overview[ProjectOverviewPage]
    Outlet --> Tasks[ProjectTasksPage]
    Tasks --> Toolbar[TaskToolbar]
    Tasks --> List[TaskList]
    Tasks --> Board[KanbanBoard]
    Board --> Column[KanbanColumn]
    Column --> TaskCard[TaskCard]
    Tasks --> TaskDialog[TaskFormDialog]
    Outlet --> Detail[TaskDetailsPage]
    Detail --> TaskForm[TaskForm]
    TaskDialog --> TaskForm
    Detail --> History[TaskActivityList]
    Outlet --> Mine[MyTasksPage]
    Mine --> Toolbar
    Mine --> List
    Outlet --> Settings[SettingsPage]
    Outlet --> Missing[NotFoundPage]
```

This is a conceptual hierarchy, not a file-per-box requirement. Shared leaf components include StatusBadge, PriorityBadge, AssigneeAvatar, EmptyState, ProgressBar, and ConfirmDialog. Presentation components receive typed data and callbacks; feature-level components connect to the store. Reuse forms between create and edit flows.

## 11. Planned folder structure

This is the target structure for the completed application. Only the scaffold subset described in [setup guide](setup.md) currently exists.

```text
taskflow/
  docs/
    README.md
    taskflow-development-plan.md
    taskflow-wireframes.md
  public/
  src/
    app/
      App.tsx
      router.tsx
    components/
      ui/                 # Selected shadcn/ui components
      layout/             # Shell, navigation, page header
      shared/             # Badges, empty states, confirmations
    features/
      dashboard/
      projects/
      tasks/
      settings/
    store/
      useTaskFlowStore.ts
      actions.ts
      selectors.ts
    services/
      storage.ts
      migrations.ts
    data/
      demoData.ts
    types/
      models.ts
    lib/
      utils.ts
      dates.ts
      validation.ts
    styles/
      globals.css         # Tailwind entry and theme tokens
    test/
      setup.ts
    main.tsx
  README.md
```

Keep feature components, pages, and their behavior tests together. Shared utilities should contain domain-independent helpers; task-specific rules stay with tasks or domain actions. Avoid generic abstraction layers before repetition appears. Documentation now lives in `~/Documents/TaskFlow/docs/` alongside the application scaffold.

## 12. Development workflow

```mermaid
flowchart TD
    Plan[Review planning documents] --> Approval{User approves implementation?}
    Approval -->|No or pending| Revise[Revise documentation only]
    Revise --> Plan
    Approval -->|Yes| Setup[Scaffold approved stack]
    Setup --> Slice[Choose one feature and acceptance criteria]
    Slice --> Model[Define types and domain behavior]
    Model --> Build[Build state actions and UI]
    Build --> Verify[Run focused tests and static checks]
    Verify --> Pass{Checks pass?}
    Pass -->|No| Fix[Fix issues]
    Fix --> Verify
    Pass -->|Yes| Review[Review accessibility and responsive behavior]
    Review --> More{Core features remain?}
    More -->|Yes| Slice
    More -->|No| Release[Production build and final acceptance review]
    Release --> Portfolio[README, screenshots, interview walkthrough]
```

Use small feature commits when working in a repository. Finish an end-to-end feature before broadening scope. Hosting publication is a separate action to perform when requested, with SPA route fallback configured.

### Development phases

| Phase | Deliverables | Exit criteria |
| --- | --- | --- |
| 0. Approval | Review scope, diagrams, stack, wireframes | User authorizes implementation |
| 1. Foundation | Vite/React/TypeScript, Tailwind, selected shadcn/ui primitives, routing, shell | Responsive navigation and direct routes work |
| 2. Domain and persistence | Models, demo data, Zustand actions/selectors, versioned storage | Updates restore on refresh; invalid storage has recovery |
| 3. Projects | Cards, forms, overview, archive/restore/delete | Complete project lifecycle works |
| 4. Tasks | Forms, details, assignment, list, board, search/filter/sort | Complete task lifecycle works across views |
| 5. Summaries and settings | Dashboard, My Tasks, activity, profile, theme, reset | Derived information matches domain data |
| 6. Quality | Focused tests, accessibility, mobile and error-state review | Acceptance criteria and build checks pass |
| 7. Presentation | README, screenshots, demo walkthrough, hosting preparation | Project is ready to explain and demonstrate |

Indicative estimate after approval: 10–14 focused working days. This is a planning estimate, not a scheduled commitment. Drag and drop follows the completed core release.

## 13. Verification and completion criteria

Automate meaningful behavior checks:

1. Creating/editing a task preserves its project relationship and validates references.
2. Changing status updates the board, progress, and dashboard consistently.
3. Combined search and filters return the correct tasks; empty results can be cleared.
4. Due today, missing dates, completed tasks, and local date rollover classify correctly.
5. Archive/restore changes active summaries and editing availability.
6. Project deletion removes dependent tasks/activity atomically; task deletion leaves no dangling activity reference.
7. Persistence restores valid data, migrates known versions, and preserves invalid data pending recovery.
8. Storage failure visibly marks the session as unsaved.
9. Invalid forms preserve input and associate error messages with fields.

Manually check desktop/mobile layouts, keyboard-only use, dialog focus, themes, direct links, reloads, no-project/no-task states, invalid IDs, and destructive confirmations. Verify production-host route fallback before sharing a hosted build.

Completion means every promised action works, no demo control is misleading, type/lint/build checks pass, targeted tests pass, and the README explains browser-only persistence and sample users.

## 14. Interview walkthrough

In a short demo: create a project, add tasks with different priorities/deadlines, assign one to yourself, complete it, show the updated dashboard, filter My Tasks, then refresh to demonstrate persistence.

Explain these decisions plainly:

- React components separate layout, feature orchestration, and reusable UI.
- TypeScript constrains developer inputs; runtime validation protects restored data.
- Zustand holds shared facts; local state holds drafts; URLs hold navigation-related choices.
- Derived selectors prevent duplicated counters from becoming inconsistent.
- Atomic actions preserve relationships when deleting or archiving entities.
- Local persistence is a deliberate frontend boundary. A future backend requires authentication, authorization, API contracts, server validation, request state, and conflict handling.

Initial setup, shell, theme, data layer, project management, task management, and [dnd-kit board movement](kanban-dnd.md) are implemented to the extent recorded in the guides. The dashboard and [My Tasks](my-tasks.md) are also implemented. [Settings](settings.md), including JSON backup controls, is implemented. Sensor-event automation passes; native browser drag verification remains restricted by this environment.
