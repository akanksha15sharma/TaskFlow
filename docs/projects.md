# Projects page and project overview

Status: project management is implemented against the existing Zustand workspace. Subsequent [task management](tasks.md) and [dashboard](dashboard.md) increments connect their interfaces to this data. My Tasks and Settings business interfaces remain placeholders.

## Available workflows

| Workflow | Behavior |
| --- | --- |
| Browse | `/projects` shows active project cards with names, descriptions, colors, target dates, and actual task progress |
| Create | New project opens the shared form; valid submission creates a record and opens its overview |
| Edit | More → Edit on a card, or Edit project in an active workspace, opens the same prefilled form |
| Delete | More → Delete opens confirmation showing the current dependent-task count; confirmed deletion removes the project, tasks, and activity |
| Archive | More → Archive preserves the data and removes the card from the Active view |
| Restore | Switch to Archived, then More → Restore; the project returns to Active and becomes editable |
| Search | Case-insensitive project-name search combines with Active/Archived filtering |
| Overview | Shows real description, progress, status counts, overdue count, target date, upcoming tasks, and project activity |
| Recovery | Missing/deleted IDs show Project not found with a Projects link; invalid storage continues to use the existing recovery notice |

The card grid and overview sections follow the planned wireframes. On narrow screens the form fields, header actions, cards, and overview columns stack. The project action disclosure is separate from the Open project link, so interactive controls are never nested inside a card link.

## Component structure

```mermaid
flowchart TD
    List[ProjectsPage] --> Filters[Search and Active/Archived controls]
    List --> Card[ProjectCard]
    Card --> Progress[ProjectProgress]
    Card --> Actions[ProjectActions]
    List --> Form[ProjectFormDialog]
    Layout[ProjectLayout and ProjectWorkspace] --> Header[PageHeader and action buttons]
    Header --> Actions
    Layout --> Form
    Layout --> Tabs[Overview and Tasks navigation]
    Tabs --> Overview[ProjectOverviewPage]
    Overview --> Progress
    Overview --> Tasks[Upcoming project tasks]
    Overview --> Activity[Project activity]
    Actions --> Delete[ProjectDeleteDialog]
    Form --> Modal[Shared ModalDialog]
    Delete --> Modal
```

- `ProjectsPage` connects stable workspace data to search/filter selectors and manages its local form/feedback state.
- `ProjectCard` presents one project. It receives calculated stats rather than storing its own progress.
- `ProjectFormDialog` owns temporary form values and validation feedback. It supports both create and edit.
- `ProjectActions` provides Edit, Archive/Restore, and Delete through a native details disclosure. Delete uses the dedicated confirmation view.
- `ProjectLayout` validates the project route. A keyed `ProjectWorkspace` owns the header, tabs, feedback, and overview edit dialog; switching project IDs resets that local state.
- `ProjectOverviewPage` reads the selected project, its tasks, and activity from the same workspace.
- `ModalDialog`, `ProjectProgress`, `FeedbackMessage`, and the existing Button/Card primitives are reusable.

The store hook now supports an optional `TaskFlowStoreProvider`. It injects an isolated store in tests; the application still uses one default store. Context supplies the dependency and does not duplicate Zustand state.

## CRUD operation workflow

```mermaid
flowchart TD
    Intent[Choose a project action] --> Kind{Action}
    Kind -->|Create or edit| Draft[Open shared form with local draft]
    Draft --> Validate{Fields valid?}
    Validate -->|No| Errors[Show field errors and retain input]
    Errors --> Draft
    Validate -->|Yes| Save[Call existing store action]
    Kind -->|Archive or restore| Save
    Kind -->|Delete| Confirm[Show dependent-task count]
    Confirm -->|Cancel| Keep[Keep workspace unchanged]
    Confirm -->|Confirm| Save
    Save --> Result{Accepted?}
    Result -->|No| Error[Show action error]
    Result -->|Yes| Updated[Update workspace and persistence status]
    Updated --> View[Refresh cards and overview]
```

### Create and edit

The form collects name, description, color, and optional target date. Name is required and limited to 80 characters; description is limited to 2,000. Dates must be valid calendar dates, and past target dates are permitted. Empty dates become `null`. Inputs have labels, error associations, and appropriate length/type attributes.

`submitProjectDraft` in `projectForm.ts` is the common form-to-store boundary. It validates the local draft and invokes `createProject` or `updateProject`. It is shared by the UI and workflow tests. The store still independently validates the final candidate and relationships.

Field errors keep the dialog open, preserve draft values, and focus the first invalid input after submission. Store errors, including a project archived/deleted while the form was open, are displayed without creating a replacement record. Cancel, close, Escape, and backdrop dismissal discard the draft without calling a mutation.

Creation navigates to the generated project ID. Editing retains the ID and creation timestamp. Clearing a description or target date is supported. Success messages say changes were applied; the shared storage notice separately reports any failed persistence.

### Archive and restore

These are immediate reversible operations. Archiving does not change task status or erase history. The active listing updates immediately, and a status message explains where to find the archived record. Archived cards offer Restore and Delete; the overview shows a read-only banner and hides editing. Restoration makes the existing record editable again.

### Delete

The confirmation identifies the project and states exactly how many tasks and related activity will be removed. Cancel is marked for initial focus. Only the destructive confirmation invokes `deleteProject`. The existing action removes dependent records in one validated update.

Deleting from a card updates the current list. Deleting the open project navigates to the appropriate Active/Archived list. Returning to an old URL displays a missing-project state instead of a fabricated workspace.

## Data flow and progress

```mermaid
flowchart LR
    Form[Project form or action] --> Store[Existing Zustand actions]
    Store --> Data[Workspace data and storage status]
    Data --> Persist[Validated localStorage adapter]
    Data --> Selectors[Project, task, and activity selectors]
    URL[URL search parameters] --> Selectors
    Selectors --> Cards[Project cards]
    Selectors --> Overview[Project overview]
    TaskChange[Task change through store] --> Store
```

The pages subscribe to stable `state.data` references and derive their display during rendering. This avoids returning newly allocated arrays from the store hook's snapshot selector. The existing store and persistence adapter remain the single source of truth; no parallel project state or saved progress counter was added.

Progress is `round(done / total × 100)`, with an empty project at 0%. The same `selectProjectStats` result drives card and overview progress. A native progress element supplies its accessible value, while visible text reports completed and total task counts.

Task creation, deletion, and status changes through the store cause subscriber updates and refresh the project views. This increment does not add task editing controls; task changes can already be made through the tested store API and will be exposed in the tasks increment.

Per-project overview counts include all tasks in that project, including when viewing an archived project read-only. Upcoming tasks are unfinished work due today through day seven, with up to five entries. Each links to its task route, whose details interface is still a placeholder. Recent activity resolves actor names and displays local date/time.

`useToday` recalculates the local date when the window regains focus and at the next local midnight, keeping overdue/deadline information current in a long-running session. Theme tokens apply to cards, disclosures, forms, native-dialog surfaces, and progress bars.

## Search and routing

Search and filter state live in the URL:

- `/projects`: Active view.
- `/projects?q=interview`: Active projects matching “interview.”
- `/projects?status=archived`: Archived view.
- `/projects?status=archived&q=campus`: Both filters combined.
- `/projects/:projectId`: Real project overview.
- `/projects/:projectId/tasks`: That project's Tasks placeholder.

Search updates replace the current history entry to avoid one Back step per keystroke. Changing Active/Archived creates a normal history entry. Clearing search preserves the selected view and unrelated parameters. Unknown status values fall back to Active.

No matches offers Clear search. An empty workspace offers Create your first project. A workspace containing only archived projects offers creation and a link to the Archived view. New projects created while browsing Archived or a restrictive search open directly in their overview so they are not hidden by those filters.

## Dialog and action accessibility

The shared native modal uses `showModal`, labeled headings/descriptions, background scroll locking, and focus restoration to a connected trigger. The project form marks the name input for initial focus; the destructive confirmation marks Cancel. Dialogs close on Escape, Close, Cancel, or a backdrop click.

More is a native details/summary disclosure, not a custom ARIA menu. Its ordinary buttons remain reachable with Tab. Clicking outside or pressing Escape closes it; Escape restores focus to its summary. Before opening a dialog, the disclosure closes and focuses its visible summary so the dialog can restore focus meaningfully.

Native focus trapping, touch interaction, positioning, and real visual responsiveness require browser verification. In-process HTML tests verify semantics and attributes, not browser focus behavior.

## Implementation files

| File/folder | Responsibility |
| --- | --- |
| `src/pages/ProjectsPage.tsx` | Searchable/filterable project grid, creation/editing dialog state |
| `src/pages/ProjectPages.tsx` | Record-aware workspace shell, live overview, retained Tasks placeholder |
| `src/features/projects/ProjectCard.tsx` | Project summary and actions |
| `src/features/projects/ProjectFormDialog.tsx` | Shared accessible form |
| `src/features/projects/projectForm.ts` | Draft creation, validation, submission, date formatting |
| `src/features/projects/ProjectActions.tsx` | Action disclosure and deletion confirmation |
| `src/features/projects/ProjectProgress.tsx` | Shared semantic progress display |
| `src/components/ui/ModalDialog.tsx` | Modal lifecycle and surface |
| `src/components/shared/FeedbackMessage.tsx` | Success/error status feedback |
| `src/hooks/useToday.ts` | Midnight/focus date refresh |
| `src/store/useTaskFlowStore.ts` | Existing singleton plus optional test-store injection |
| `scripts/test-projects.mjs` | Project workflow integration checks |

The shared Button now supports default, primary, and destructive variants. PageHeader accepts an action area that stacks on mobile. No dependencies were added.

## Tests and verification

```bash
npm run test:projects
npm test
npm run build
```

The project suite covers:

- Actual project cards, progress values, and creation controls.
- Combined case-insensitive search, archive scope, and fresh URL renders.
- No results, no projects, and archived-only empty states.
- Invalid drafts, field errors, and unchanged data after rejected submission.
- Creation/editing through the exact submission function used by the UI, then rendering persisted results in the actual routes.
- Archive/restore visibility and read-only editing restrictions.
- Deletion-confirmation content and Cancel autofocus markup.
- Cascading deletion, missing-project URLs, and unaffected unrelated projects.
- Progress consistency after task status changes and actual store subscription notifications.
- Real upcoming task links/statuses, project history, form prefill, and no save during form rendering.
- Stale edits, failed writes, preserved corrupt saves, and escaped user-provided text.

The suite uses real stores, shared route configuration, and the actual React components with injected memory storage. After actions, it creates a fresh store from that same saved workspace for server rendering; Zustand's server snapshot represents that restored initial state. This checks the complete form-submission/data/persistence/render pipeline without pretending to mount a live browser.

The existing data and navigation suites remain in `npm test`. Layout tests now follow real project IDs and verify missing-record recovery instead of the earlier fake preview IDs.

Verification on 2026-11-28: all 51 tests passed (27 data, 15 project workflows, 9 layout/navigation). `npm run build` passed TypeScript checking and produced the production assets. Documentation links and all three new Mermaid diagram fences were verified.

Browser QA remains unverified because the environment blocks socket operations and headless browser startup. No new browser attempt was made without a change in that restriction. Automated tests do not execute React effects, simulate typing/clicking through native dialogs, or prove mounted component rerendering/focus restoration.

### Local browser checklist

1. At desktop and mobile widths, search active projects and switch to Archived; refresh to check the URL state.
2. Create a project, submit a blank name to see validation, then create valid data and confirm the overview opens.
3. Edit every field, clear the optional date, save, and confirm the card and overview agree. Cancel a draft and confirm it is discarded.
4. Archive a project, find it in Archived, open its read-only overview, restore it, and confirm editing returns.
5. Open deletion confirmation, cancel once, then confirm and verify the dependent project data disappears; revisit the old URL.
6. Verify light/dark surfaces, single-column layouts, no horizontal overflow, keyboard navigation, Escape/backdrop handling, scroll locking, and focus restoration.
7. Reload after changes to confirm persistence. To inspect live progress later, change task state through the store/API or the future tasks UI; no project progress field should be edited manually.

## Interview explanation

“The Projects page owns presentation and local drafts, while Zustand owns project facts and business rules. Search is bookmarkable URL state. Cards and the overview share selectors, so progress is always calculated from tasks. One form handles creation and editing, and one action component handles archive, restoration, and confirmed deletion. Persistence and relationship validation stay in the existing data layer.”

### References

- [React Router search parameters](https://reactrouter.com/api/hooks/useSearchParams)
- [React controlled inputs](https://react.dev/reference/react-dom/components/input)
- [Native dialog behavior](https://developer.mozilla.org/en-US/docs/Web/HTML/Reference/Elements/dialog)
