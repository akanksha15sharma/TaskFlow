# TaskFlow data, state, and persistence

Status: the data layer is implemented and tested. The [quality review](quality-review.md) adds single-pass progress aggregates and separates file import limits from local snapshot decoding. [Projects](projects.md), [task management](tasks.md), and the [dashboard](dashboard.md) connect their interfaces to this store. The theme control uses shared workspace settings, and storage recovery is available in the application shell. Task updates include changed-field summaries in activity messages without changing the saved schema.

Fresh startup and compatibility are described in the [personal workspace guide](personal-workspace.md). New workspaces require profile setup and start empty; historical sample data is available only to explicit test fixtures.

## Data models

Definitions live in [models.ts](../src/types/models.ts). Each collection is a `Record<string, Entity>` indexed by its stable ID. There is one settings object.

| Model | Fields |
| --- | --- |
| User | `id`, `name`, derived `initials`, `avatarColor` |
| Project | `id`, `name`, `description`, `color`, nullable `targetDate`, nullable `archivedAt`, `createdAt`, `updatedAt` |
| Task | `id`, `projectId`, `title`, `description`, `status`, `priority`, nullable `assigneeId`, nullable `dueDate`, `createdAt`, `updatedAt` |
| Activity | `id`, `projectId`, nullable `taskId`, `actorId`, `type`, `message`, `createdAt` |
| Settings | `currentUserId`, `theme`, `workspaceName`, `defaultTaskView`, `onboardingComplete` |
| Workspace | `users`, `projects`, `tasks`, `activities`, `settings` |

Enums are small string unions: status is `todo`, `in_progress`, or `done`; priority is `low`, `medium`, or `high`; theme is `light` or `dark`. Project/avatar colors use an explicit five-color palette.

Calendar dates use `YYYY-MM-DD`, while timestamps use canonical ISO strings. Calendar validation rejects impossible dates such as February 30. IDs use short lowercase letters/numbers/hyphens/underscores; new records use `crypto.randomUUID()`.

### Relationships

```mermaid
erDiagram
    PROJECT ||--o{ TASK : contains
    USER o|--o{ TASK : "is assigned to"
    USER ||--o{ ACTIVITY : performs
    PROJECT ||--o{ ACTIVITY : records
    TASK o|--o{ ACTIVITY : "provides optional context"
    USER ||--o| SETTINGS : "is current user for"
```

Each task belongs to one existing project and has zero or one existing assignee. Each activity references an existing project and actor, and optionally a task in that same project. Settings references an existing current user. Profiles are local records, not authenticated accounts. New workspaces contain only the profile entered during setup; imported and existing profiles retain their IDs and references.

The data parser validates both individual fields and these relationships. A TypeScript type alone cannot validate JSON loaded at runtime.

## Personal initialization and test fixtures

[personalWorkspace.ts](../src/data/personalWorkspace.ts) creates a valid in-memory pending workspace with no projects, tasks or activity. Onboarding hides this internal bootstrap identity and does not automatically persist it. `completeOnboarding` validates the entered profile, workspace name and avatar color, marks setup complete and saves the first personal snapshot. New task forms default to that current profile.

Existing version-one snapshots missing `onboardingComplete` default to complete, with all records preserved and no automatic rewrite. Invalid or unreadable saved data remains protected. The [personal workspace guide](personal-workspace.md) explains these boundaries and includes current data-flow diagrams.

Historical sample records live in [workspace.ts](../scripts/fixtures/workspace.ts) and are explicitly selected by regression tests through a test-only factory. They are not imported by the application. Production artifact checks reject known sample strings.

## Store structure and responsibilities

[createTaskFlowStore.ts](../src/store/createTaskFlowStore.ts) creates an isolated vanilla Zustand store. [useTaskFlowStore.ts](../src/store/useTaskFlowStore.ts) exports the single browser store and a small React hook around `useStore`.

The store has three parts:

1. `data`: the persisted workspace facts.
2. `persistence`: transient status and a user-facing explanation.
3. Actions: methods that validate and apply domain changes.

The factory accepts optional storage, clock, ID generator, and initial theme. Tests inject these to keep dates, generated IDs, and storage failures deterministic. Production uses browser storage, the current clock, and UUIDs.

### State management workflow

```mermaid
flowchart LR
    UI[UI event] --> Action[Typed store action]
    Action --> Rules[Business rules and validation]
    Rules -->|Valid| Commit[Commit workspace and persistence status]
    Rules -->|Invalid| Error[Return actionable error]
    Commit --> Selectors[Pure selectors]
    Selectors --> Render[React subscriptions update]
    Commit --> Storage[Save domain data when allowed]
```

In implementation, the candidate is fully validated, saving is attempted synchronously when permitted, and Zustand receives one update containing the data and resulting persistence status. Related entity changes never become visible as partially applied updates.

Do not mutate `state.data` directly or use `setState` for application edits; call an action. Form drafts and open dialogs remain local React state. Search/filter choices still belong in URL parameters when those UI features are built.

### Action API

| Area | Actions |
| --- | --- |
| Projects | `createProject`, `updateProject`, `archiveProject`, `restoreProject`, `deleteProject` |
| Tasks | `createTask`, `updateTask`, `changeTaskStatus`, `assignTask`, `deleteTask` |
| Users | `createUser`, `updateUser`, `deleteUser` |
| Settings | `updateSettings`, convenience `setTheme`; validated `replaceWorkspace` for confirmed import |
| Setup / recovery | `completeOnboarding`, `retrySave`, `continueWithoutSaving`, `reloadWorkspace`, `clearWorkspace` |

Domain actions return `ActionResult`: either `{ ok: true, value }` or `{ ok: false, error }`. Creation returns the new ID; successful updates/deletes return an undefined value. Validation failures do not change memory or disk. A successful domain action means the session change was accepted; a failed disk write is reported separately through `persistence.status = 'unsaved'`.

Activities are automatically appended by project/task actions and remain read-only audit records. There are no arbitrary activity edit/delete methods. Settings is a singleton that can be updated, not created or deleted. User management is available at the data-layer level; [Settings](settings.md) edits the current profile; teammate administration remains outside the interface.

### Business rules

- Names and titles are trimmed and required. Project/user names allow up to 80 characters, task titles up to 120, and descriptions up to 2,000.
- New projects default to indigo. New tasks default to To Do, Medium priority, no assignee, and no due date.
- Updates whitelist editable fields. Callers cannot replace IDs, creation timestamps, or a task's project through a patch.
- Assigned users and referenced projects must exist.
- Archived projects are readable but cannot be edited, receive tasks, or have tasks edited/deleted until restored. An archived project can still be deleted as a whole.
- Task changes touch the parent project's update timestamp and append an activity in the same state update.
- Deleting a task removes its linked activities and adds a project-level deletion entry with no dangling task reference.
- Deleting a project removes its tasks and activities in one update.
- Updating a user recomputes initials. The current user cannot be deleted; users referenced by tasks or activity history must be retained. Unassign tasks first when applicable; activity actors remain for historical integrity.
- Changing `currentUserId` selects a different saved local profile; it does not perform authentication or permission checks.

Validation reconstructs whitelisted objects and rejects malformed record keys and dangling references. It runs at the load boundary and before every committed domain change. This is intentionally straightforward for a small browser dataset; it trades some full-workspace validation work for clear invariants. No extra validation or immutable-update dependency is needed.

## Derived selectors

[selectors.ts](../src/store/selectors.ts) contains pure functions that take `Workspace` data. Results are computed rather than saved.

| Selector | Responsibility |
| --- | --- |
| `selectCurrentUser` | Resolve the selected user |
| `selectProjectById`, `selectTaskById` | Safe single-record lookups |
| `selectProjects` | Active/archived project list, name search, alphabetical order |
| `selectTasks` | Combined title search, project/status/priority/assignee filters, scope and sorting |
| `selectMyTasks` | Current user's tasks in active projects |
| `selectProjectStats` | Total, status counts, rounded percentage complete |
| `selectDashboard` | Active-project and task summaries |
| `selectOverdueTasks`, `selectUpcomingTasks` | Deadline views |
| `selectActivities` | Latest project/task history with an optional limit |

Task filters combine. `assigneeId: null` means unassigned; omitting the filter means any assignee. Task scope defaults to active projects; `archived` and `all` are explicit alternatives. Missing due dates sort last in both directions. Due-date ties use creation time and ID; creation-time sorting uses ID to break ties.

An unfinished task is overdue only if its date is before the user's local today. Due-today, done, and undated tasks are not overdue. Upcoming deadlines include today through day seven, inclusively, and exclude overdue/completed tasks. Project progress is rounded to a whole percentage; an empty project is 0%.

Selectors accept an explicit `today` for repeatable tests, defaulting to the local calendar date. They have no timers or effects. The live pages use `useToday` to refresh their date input on window focus and midnight rollover.

For React subscriptions, select primitives or stable stored references. For aggregate objects/arrays, use Zustand's `useShallow`, or subscribe to stable input references and derive with `useMemo`. Avoid returning a freshly allocated selector result directly from a default `useStore` selector on every read.

## Persistence and safe recovery

[storage.ts](../src/services/storage.ts) reads and writes one localStorage key, `taskflow.workspace`, with the envelope `{ schemaVersion: 1, data: Workspace }`. Actions, transient notices, filters, dialogs, and derived totals are not serialized.

### Persistence workflow

```mermaid
flowchart TD
    Start[Create store] --> Read[Read saved envelope]
    Read --> Check{Read result}
    Check -->|Valid version and data| Restore[Restore saved workspace]
    Check -->|No saved data| Setup[Show onboarding without writing]
    Check -->|Invalid or unsupported| Preserve[Preserve original and show setup with recovery]
    Check -->|Read unavailable| Session[Show setup without writing]
    Restore --> Edit[Validated actions]
    Setup -->|Complete personal setup| Edit
    Edit --> Save[Attempt save]
    Save -->|Success| Saved[Saved status]
    Save -->|Failure| Unsaved[Keep memory and offer retry]
    Preserve --> Recover[User chooses recovery]
    Session --> Recover
    Recover -->|Temporary mode| NoWrite[Continue without saving]
    Recover -->|Confirmed clear| Clear[Empty work and keep current profile]
    Recover -->|Confirmed reload| Read
```

The implementation uses a small explicit persistence adapter at the action boundary rather than Zustand's automatic `persist` middleware. This keeps the preservation rule visible: if saved data could not be safely read, no ordinary action or retry may overwrite it. Only explicit confirmed import or clear enables replacement. It also makes data plus save-status changes atomic for subscribers.

This is a deliberate simplification of the original middleware proposal. Zustand remains the state manager; the adapter owns JSON, version validation, storage exceptions, and write permission. Zustand's [persist documentation](https://zustand.docs.pmnd.rs/reference/middlewares/persist) describes the standard automatic approach and notes that runtime validation is still required for restored JSON.

| Status | Meaning | Recovery |
| --- | --- | --- |
| `saved` | Snapshot saved, or an empty first visit without a storage error | Setup creates the first snapshot; normal actions then save automatically |
| `unsaved` | A write failed after safe initialization | Keep working in memory; retry saving |
| `invalid` | Malformed JSON, unsupported schema, bad fields or relationships | Preserve payload; temporary mode, confirmed reload, or confirmed clear/import |
| `unavailable` | Initial/reload storage read failed | No automatic writes; temporary mode, confirmed reload, or confirmed clear/import |
| `temporary` | User chose to work without persistence | No writes until confirmed reload/clear/import |

`retrySave` only writes in saved/unsaved mode. It cannot bypass invalid-data or unread-data protection. `reloadWorkspace` intentionally discards current session changes after UI confirmation and validates disk contents again. `clearWorkspace` empties projects, tasks and activity and removes other profiles after UI confirmation, retaining the current profile/preferences; a failed write keeps the session state with an unsaved warning.

[PersistenceNotice](../src/components/shared/PersistenceNotice.tsx) exposes these choices only when needed. Reload and emergency recovery use native confirmation dialogs; Settings uses the shared modal for clear/import confirmation. The data actions themselves do not open dialogs, so they stay testable and can be reused by future forms.

Schema version 1 is the first workspace schema. Other versions are preserved and offered recovery; there are no speculative migrations. Add a tested migration when an actual version 2 exists. The previous standalone `taskflow.theme` key is read only as a first-seed preference; restored workspace settings take precedence and all new theme changes save inside the workspace envelope.

Limits: data is local to this browser/origin, stored as plain JSON, and intended for one active editing tab. Clearing browser storage removes it. There is no multi-tab conflict merging, backend synchronization, authorization, or cross-device guarantee.

## File structure added in this phase

```text
src/
  types/models.ts                 # Domain types and action input/result types
  data/personalWorkspace.ts       # Empty pending workspace; historical fixtures are under scripts/fixtures
  lib/dates.ts                    # Calendar helpers
  lib/validation.ts               # Runtime parser and relationship validation
  services/storage.ts             # Versioned load/save adapter
  store/createTaskFlowStore.ts     # Testable store factory and actions
  store/useTaskFlowStore.ts        # Browser singleton and React hook
  store/selectors.ts              # Derived views and counts
  components/shared/
    PersistenceNotice.tsx         # Minimal recovery controls
scripts/
  test-data.mjs                    # Domain/persistence checks
  test-layout.mjs                  # Existing route/layout checks
```

The existing theme utility, main entry point, navbar toggle, and application shell were updated to read the unified settings record. No new dependencies were installed.

## Testing and workflow

```bash
npm run test:data
npm run test:layout
npm test
npm run build
```

The data suite uses real store instances with injected memory storage, a fixed clock, and deterministic IDs. It uses explicit historical fixtures to cover data validity, save/restore without reseeding, CRUD, immutable snapshots, activity generation, atomic cascades, archive rules, user references, settings persistence, combined filters, sorting, local dates, deadline boundaries, malformed/unsupported saves, failed reads/writes, explicit recovery, ignored unknown fields, and ID collisions.

The layout suite continues to render actual routes and validate navigation using the shared route tree. Existing theme tests were moved into the data suite because the workspace now owns that preference.

Verification on 2026-11-28: all 27 data tests and 9 layout/navigation tests passed (36 total). The production build passed TypeScript checking and generated the static assets. Documentation links and all three Mermaid diagram fences were checked.

TypeScript checking is part of `npm run build`. The tests run entirely in process; they do not need a network port, browser download, or backend. Native confirmation clicks and real localStorage/browser interactions remain manual checks because this environment blocks browser/socket startup. The adapter is exercised with storage implementations that reproduce successful access, denied reads, and failed writes.

For manual verification, complete setup in a clean browser profile, create a project/task and export a backup. In another isolated profile, place invalid JSON under `taskflow.workspace` and reload: setup and recovery should appear, and ordinary setup must preserve the invalid saved bytes. A confirmed backup import or empty-workspace recovery explicitly enables replacement. See the [personal workspace guide](personal-workspace.md) for the tested user and data flows.
