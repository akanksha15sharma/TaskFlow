# Task management

Status: each project's Tasks page and individual task details are implemented using the existing Zustand store. Project progress and activity history reflect task mutations. The subsequent [dashboard](dashboard.md) connects live summaries and quick actions; [My Tasks](my-tasks.md) now reuses the task components for personal assignments; [Settings](settings.md) now supplies saved workspace preferences and a default project task view.

## What is available

- Create tasks within an existing active project.
- Edit title, description, status, priority, assignee, and optional due date in one shared form.
- Change status directly from list, board, or task details.
- Delete tasks after a confirmation explaining the history consequences.
- Browse responsive list and three-column board views of the same tasks.
- Search titles, combine status/priority/assignee filters, and sort by due or creation date.
- Open a direct task-details route with full description, task information, parent navigation, and real activity history.
- Read archived-project tasks, with mutations unavailable until the project is restored.

The task-management increment added no backend or persistent entity schema. The subsequent [Kanban integration](kanban-dnd.md) installs dnd-kit for drag and drop while retaining keyboard-accessible status selects.

## Main workflows

| Action | Behavior |
| --- | --- |
| New task | Opens the shared form in the current project; defaults to To Do, Medium, Unassigned, and no date |
| Add task in a board column | Opens the same form with that column's status preselected |
| Save | Validates fields, calls the existing store action, closes on success, and offers View saved task |
| Edit | Prefills the same form; preserves task ID, project, and creation timestamp |
| Change status | Updates the store immediately; the task moves to its matching board column and progress is recalculated |
| Assign/unassign | Choose a sample teammate or Unassigned in the edit form |
| Clear date | An empty date becomes `null`; past dates are permitted |
| Delete | Confirmation removes the task and its linked history; a project-level deletion entry remains |
| Open details | `/tasks/:taskId` resolves the real task and parent project |
| Missing record | Displays Task not found with a Projects recovery link |

Newly saved tasks may be hidden by the current filters. A direct View saved task link remains available, so creation does not silently change the user's filters. Filters and view mode remain in the URL after mutations.

## Component structure

```mermaid
flowchart TD
    Project[ProjectTasksPage] --> Toolbar[TaskToolbar]
    Project --> List[TaskList]
    Project --> Board[TaskBoard]
    List --> Card[Shared TaskCard]
    Board --> Card
    Card --> Status[TaskStatusSelect]
    Card --> Actions[TaskActions]
    Card --> Labels[PriorityBadge and TaskDueDate]
    Project --> Form[TaskFormDialog]
    Details[TaskDetailsPage] --> Form
    Details --> Status
    Details --> Actions
    Details --> History[Shared ActivityList]
    Actions --> Delete[TaskDeleteDialog]
    Form --> Modal[Existing ModalDialog]
    Delete --> Modal
```

`ProjectTasksPage` is nested under the existing project workspace. It owns only page-local draft/dialog/feedback state. Stable workspace data comes from the existing store hook; filtered arrays are derived during rendering.

`TaskToolbar` owns no duplicate filter state: it reads and updates URL search parameters. `TaskList` and `TaskBoard` receive the same filtered tasks. Their shared TaskCard renders the title link, status control, priority, assignee, due date, and edit/delete actions. List rows use a responsive grid that stacks on mobile, avoiding duplicate desktop/mobile controls.

`TaskDetailsPage` resolves a real task before rendering a keyed workspace, so switching task IDs resets local editing state. It renders the full description, all task information, mutation controls, and the task's activity. Parent-project links work even when opening the task directly rather than navigating from a list.

Forms and confirmations reuse ModalDialog, Button, existing theme tokens, feedback messages, and the store provider. ActivityList is now shared by project overview and task details. The date formatter is a common calendar utility rather than a dependency on project forms.

## Task lifecycle

```mermaid
stateDiagram-v2
    state "To Do" as Todo
    state "In Progress" as InProgress
    [*] --> Todo: Create with default status
    Todo --> InProgress: Start
    InProgress --> Done: Complete
    InProgress --> Todo: Replan
    Todo --> Done: Complete directly
    Done --> InProgress: Resume
    Done --> Todo: Reopen
    Todo --> Deleted: Confirm delete
    InProgress --> Deleted: Confirm delete
    Done --> Deleted: Confirm delete
    Deleted --> [*]
```

All three statuses can also be selected at creation, including creation from a board column. These are flexible project-management statuses; no artificial transition restrictions are introduced. Archived projects suspend all mutations while retaining readable task data. Restoration resumes the same task lifecycle.

## Forms and validation

`taskForm.ts` provides a draft factory, field validation, and `submitTaskDraft`, the same submission boundary used by the UI and tests.

- Title is trimmed, required, and at most 120 characters.
- Description is at most 2,000 characters.
- Status and priority must be allowed values.
- Assignee must reference a current workspace user or be empty/Unassigned.
- Due date is a real `YYYY-MM-DD` calendar date or empty; impossible dates are rejected.
- A task can only be edited from its own project's context. The form does not move tasks between projects.

Drafts stay local until submission. Invalid submissions preserve input, show field-linked errors, and focus the first invalid field after rendering. Store errors, such as deletion or archiving while the form was open, keep the form open with an explanation. Cancel, Close, Escape, and backdrop dismissal discard the draft without a mutation.

Runtime business validation remains in the store as well. The UI does not bypass archived-project checks, entity relationships, or protected fields. Failed validation changes neither memory nor disk.

## Data flow, progress, and activity

```mermaid
flowchart LR
    UI[Task form or status control] --> Action[Existing Zustand task action]
    Action --> Validate[Validate fields and relationships]
    Validate --> Update[One update: task, parent timestamp, activity]
    Update --> Persist[Existing versioned storage adapter]
    Update --> Selectors[Shared task and project selectors]
    Selectors --> Views[List, board, and task details]
    Selectors --> Progress[Project cards and overview progress]
    Selectors --> History[Task and project history]
    Persist -->|Write failure| Notice[Keep session data and show storage notice]
```

The existing store action validates its candidate, attempts a save where permitted, and publishes domain data with its persistence status in one notification. A failed write leaves usable session state; invalid previously saved data remains protected until explicit recovery.

There is no separate task state per view and no saved progress counter. `selectProjectStats` derives completion from task status. Creating, completing, reopening, or deleting tasks updates the project cards and overview through the same workspace subscription.

Task creation records the title in its activity message. Updates continue to use the existing `task_updated` activity type, but their messages now identify changed fields and values for status, priority, assignee, and due date. Title/description changes are labeled without duplicating their potentially long contents. Older stored messages remain valid; no migration is required.

Task details shows all its linked activity, while project overview retains its recent-history summary. Deleting a task removes its task-linked history and writes a project-level deletion entry without a dangling task ID. Deleting a project still cascades through its tasks and activities atomically.

## Search, filters, and views

Examples:

- `/projects/project-placement/tasks`: default task list.
- `?view=board`: board mode.
- `?q=resume&status=todo&priority=high&assignee=user-you`: combined filters.
- `?assignee=unassigned`: only tasks without an assignee.
- `?sort=dueDate&direction=desc`: latest due dates first.
- `?sort=createdAt&direction=desc`: newest tasks first.

Search is trimmed and case-insensitive. Only tasks from the route's project are selected; URL parameters cannot change that project context. Invalid status, priority, or user filters fall back to no restriction. Unknown sort/direction values fall back to earliest due date.

Search uses history replacement to avoid one history entry per keystroke. Other controls use normal URL navigation. Clear filters preserves view mode and unrelated query parameters. List and board always consume the same results, and column counts reflect the current filters. Empty board columns stay visible and still offer column-specific creation for active projects.

Undated tasks sort last in either direction. Due-today, completed, and undated tasks are not overdue. Overdue uses local calendar dates and is explicitly labeled in text. The existing `useToday` hook refreshes deadline labels at midnight and when the window regains focus.

## Archived projects and navigation

The existing project workspace displays its archive banner and restore action. Its tasks remain visible in both views, but New/Add/Edit/Delete controls and per-task status selects are unavailable. Task details has its own read-only banner linking to project overview for restoration. Store-level protections apply even to stale form submissions.

Deleting from a list/board removes the record in place. Deleting from task details navigates to the parent project's task list. Old task URLs then show a missing-task state. Existing project tabs, task-title links, overview deadlines, breadcrumbs, browser history, and direct URLs all share the same routes.

## Responsive and accessible behavior

- List rows are a single set of controls that reflow into cards below the wide-screen breakpoint.
- The board scrolls inside its own labeled, keyboard-focusable region and preserves all three columns.
- Task details stacks its main content and information card on small screens.
- All form controls have labels; status selects include the task title in their accessible names.
- Priority and overdue states have text, not color alone.
- Destructive confirmations mark Cancel for initial focus and explain task-history removal.
- The existing native modal supplies modal behavior, scroll locking, and focus restoration in the browser.

## Files

| File | Responsibility |
| --- | --- |
| `src/pages/ProjectTasksPage.tsx` | Project-scoped task page, filter/view integration, dialog state |
| `src/pages/TaskDetailsPage.tsx` | Real task resolution, details, edit/delete, and history |
| `src/features/tasks/TaskFormDialog.tsx` | Shared create/edit form |
| `src/features/tasks/taskForm.ts` | Drafts, field validation, safe submission |
| `src/features/tasks/TaskToolbar.tsx` | URL-based search, filtering, sorting, and view controls |
| `src/features/tasks/taskFilters.ts` | Safe parsing and clearing of filter parameters |
| `src/features/tasks/TaskViews.tsx` | Responsive list, board, and shared cards |
| `src/features/tasks/TaskPresentation.tsx` | Status control, priority badge, due-date label |
| `src/features/tasks/TaskActions.tsx` | Edit/delete controls and confirmation |
| `src/lib/taskDisplay.ts` | Common labels and activity descriptions |
| `src/components/shared/ActivityList.tsx` | Shared project/task history presentation |
| `scripts/test-tasks.mjs` | Task workflow integration suite |

The route definition now imports the separate ProjectTasksPage. Project overview reuses ActivityList. Existing store task actions and calendar formatting received small presentation-related updates; their data schema and validation boundaries remain intact.

## Testing

```bash
npm run test:tasks
npm test
npm run build
```

The task suite covers list scoping, board columns, combined URL filters, unassigned work, sorting and invalid filters, empty states, creation with every field, invalid drafts, editing and nullable clearing, all status lifecycle changes, progress subscriptions, meaningful task/project history, safe deletion confirmation markup, cascade behavior, missing records, archived read-only views/restoration, prefilled forms, stale/cross-project submissions, calendar labels, storage failure protection, and escaped text.

Tests use real store actions, the exact submission helper used by the UI, injected storage, the actual shared routes, and React rendering. After mutations, a fresh store reads that same persisted workspace for server-rendered view checks, matching Zustand's initial server snapshot. Subscription assertions separately verify that actions notify derived progress updates.

The original data, project, and navigation suites remain part of `npm test`. No browser or DOM-test dependencies were added. Native dialog interaction, keyboard focus, typing/clicking through mounted forms, live visual rerendering, and responsive appearance remain manual browser checks because this environment blocks socket/browser startup. In-process tests do not claim to verify those behaviors.

Verification on 2026-11-28: all 70 automated tests passed (27 data, 15 project, 19 task, and 9 layout/navigation tests). The production build passed TypeScript checking and generated its static assets. Documentation links and the three new Mermaid diagram fences were verified.

### Local browser checklist

1. Open a project → Tasks. Create a task with all fields, try a blank title, cancel a draft, and check valid input persists after reload.
2. Edit every field and clear the date/assignee. Confirm list, board, and details agree.
3. Switch status through To Do → In Progress → Done → To Do. Check board placement, project progress, and both histories.
4. Add from each board column and confirm its preselected status. Combine filters, sort, clear filters, and refresh the URL.
5. Open task details directly, follow parent links, cancel deletion, then confirm deletion and revisit the old URL.
6. Archive the project and verify read-only list/board/details. Restore it and confirm editing returns.
7. Check mobile layout, local board scrolling, light/dark contrast, Escape/backdrop dismissal, focus restoration, and background scroll locking.

## Interview explanation

“Tasks are stored once in Zustand and linked to projects by ID. The list, board, details, and project overview all derive from those same facts. A shared form handles creation and editing, and existing store actions validate changes, update activity, and persist the workspace. Progress is calculated from completed tasks, so reopening or deleting a task updates it automatically.”
