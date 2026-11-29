# My Tasks

The [personal-workspace release](personal-workspace.md) adds New task directly on this page when an active project exists. It uses the project picker and task form, defaults the assignee to the current profile, and shows project-creation guidance when the workspace is empty.

Status: `/my-tasks` now shows the current user's assignments across active projects. It uses the existing Zustand data, task rows, status controls, edit dialog, deletion confirmation, feedback, theme tokens, and routing. No dependencies or persistence schema changes were needed.

## Behavior and layout

The page follows the personal-task wireframe: title and project navigation, search, filters, task list, and useful empty states. Rows show task details, priority, deadline/overdue text, parent project links, quick status controls, Edit, and Delete. Filters stack on narrow screens, use two columns on small screens and five on wide screens. Existing semantic colors support both themes; overdue is communicated with text as well as color.

Completed tasks remain visible by default. Other users' assignments, unassigned tasks, and archived-project tasks are excluded. This is frontend view scoping, not authentication or backend authorization.

```mermaid
flowchart TD
    Shell[App shell and router] --> Page[MyTasksPage]
    Page --> Workspace[MyTaskWorkspace keyed by current user]
    Workspace --> Header[PageHeader and feedback]
    Workspace --> Toolbar[MyTasksToolbar]
    Toolbar --> Controls[Shared status, priority and sort controls]
    Workspace --> Rows[Shared TaskList and TaskCard]
    Rows --> Status[TaskStatusSelect]
    Rows --> Actions[TaskActions: edit and delete]
    Rows --> Links[Task details and project links]
    Workspace --> Dialog[Shared TaskFormDialog]
    Workspace --> Empty[No assignments or no matching tasks]
```

## Filtering and sorting

`myTaskFilters.ts` is the small, independently testable query layer. `readMyTaskFilters` parses URL parameters, reusing existing status/priority validation. `selectMyTaskContent` derives the visible list and counts without duplicating records in Zustand.

| Parameter | Behavior |
| --- | --- |
| `q` | Trimmed, case-insensitive title search |
| `project` | One active project; missing or archived IDs show no matches and an Unavailable project option |
| `status` | Todo, in progress, or done |
| `priority` | Low, medium, or high |
| `deadline` | All, overdue, today, or next7days |
| `sort` | dueDate (default), createdAt, or priority |
| `direction` | asc (default) or desc |

Filters combine with AND. Invalid enum values fall back to defaults. URL assignee/scope values cannot override current-user and active-project restrictions. Clear filters removes only this page's managed parameters. Search replaces the current history entry; select changes add history entries. Refresh and back/forward preserve the URL selection.

Overdue means unfinished and due before the local calendar date. Today and Next 7 days also exclude completed and undated tasks. Next 7 days includes today through today plus seven days, matching the dashboard deadline convention. `useToday` refreshes the date at midnight and on window focus.

Due-date ordering places undated work last in both directions. Priority ordering uses low/medium/high rank, then earliest due date, then creation date and ID for stable ties. Creation-date ordering uses ID as a tie-breaker. The existing project toolbar retains its original sorting choices.

The result count is filtered; the total and overdue summary always describe all current-user active assignments. The label explicitly says so, avoiding a misleading zero when filters hide overdue work.

```mermaid
flowchart TD
    URL[URL search parameters] --> Parse[Validate supported filters]
    Store[Zustand workspace] --> Scope[Current user plus active projects]
    Parse --> Match[Match title, project, status and priority]
    Scope --> Match
    Match --> Sort[Sort deterministically]
    Sort --> Deadline[Apply deadline window using local today]
    Deadline --> List[Visible tasks]
    Scope --> Counts[Unfiltered assignment and overdue counts]
    List --> Render[Render shared rows or empty state]
    Counts --> Render
```

## Mutation and navigation workflow

Quick status changes call the existing `changeTaskStatus` action. Edit opens the same form used inside a project; it supports title, description, status, priority, assignee and due date. Delete uses the existing confirmation and action. Project progress, dashboard summaries, task details and activity all derive from the same updated data. Status controls avoid writes for unchanged values.

If editing reassigns a task, it immediately leaves My Tasks and feedback explains why. A View saved task link still allows inspection. Switching the current user resets page-local dialog/feedback state. If an open task is deleted, unassigned or archived externally, the editor closes with feedback rather than permitting a stale edit. Store actions independently validate mutations.

```mermaid
sequenceDiagram
    actor User
    participant Page as My Tasks and shared controls
    participant Store as Zustand actions
    participant Storage as localStorage
    participant Views as Selectors and subscribed pages
    User->>Page: Change status, save edit or confirm delete
    Page->>Store: Existing validated action
    alt Valid mutation
        Store->>Store: Update task, project timestamp and activity
        Store->>Storage: Persist validated workspace
        Store-->>Views: Publish new state
        Views-->>Page: Recompute membership, filters, counts and progress
        Page-->>User: Updated rows and feedback
    else Invalid or archived task
        Store-->>Page: Return error without mutation
        Page-->>User: Explain failure
    end
```

Storage failure retains session changes and uses the existing unsaved-state warning. Corrupt saved data follows the existing safe recovery path and is not silently overwritten. Filter URLs are not stored in workspace data.

```mermaid
flowchart LR
    Open[Open My Tasks] --> Filter[Search, filter or sort]
    Filter --> Rows[Read matching assignments]
    Rows --> Status[Quick status update]
    Rows --> Edit[Edit existing task]
    Rows --> Delete[Confirm deletion]
    Rows --> Details[Open task details]
    Rows --> Project[Open parent project]
    Status --> Refresh[Recompute list and related views]
    Edit --> Refresh
    Delete --> Refresh
    Refresh --> Rows
    Filter --> Empty[No matches]
    Empty --> Clear[Clear filters or browse projects]
    Clear --> Rows
```

## Files and verification

| File | Responsibility |
| --- | --- |
| `src/pages/MyTasksPage.tsx` | Page orchestration, editor, feedback and empty states |
| `src/features/my-tasks/MyTasksToolbar.tsx` | Responsive URL-based controls |
| `src/features/my-tasks/myTaskFilters.ts` | Query parsing, scoping and deadline selection |
| `src/features/tasks/TaskFilterControls.tsx` | Controls shared with project task toolbar |
| `src/features/tasks/TaskViews.tsx` | Shared task rows, optional project context |
| `src/store/selectors.ts` | Existing scoped selectors plus priority sorting |
| `scripts/test-my-tasks.mjs` | Seventeen focused regression tests |

Verification result: all 137 tests passed (including 17 My Tasks tests), and the TypeScript-checked production build passed. Run `npm run test:my-tasks`, `npm test`, and `npm run build`. The focused suite covers ownership and active scope, rendered links/actions, combined filters, date boundaries, completed/undated tasks, all sorting modes, invalid/stale/hostile URLs, clearing and navigation history, status-driven progress/activity/persistence, reassignment, user switching, unassignment, archive/restore/delete, empty states, form prefill/validation and storage failures/corruption.

These tests exercise actual store actions, form submission helpers, pure selectors, memory-router navigation and server-rendered React pages restored from saved state. They do not simulate mounted browser clicks or prove visual responsiveness. The environment denies browser/socket operations, so check the following locally with `npm run dev`: narrow/wide layouts and both themes; typing/select changes and back/forward; keyboard labels and focus; status controls; edit dialog reassignment/date clearing; delete confirmation; task/project links; refresh persistence and midnight/focus overdue refresh.

Interview explanation: “Zustand stores task facts once. My Tasks derives a current-user active-project view, with URL filters for shareable navigation. Shared task controls call the same validated actions as the project board, so progress, activity and persistence stay consistent.”
