# Personal workspace and onboarding

TaskFlow now starts as a personal workspace rather than a preloaded demonstration. Fresh visits create no projects, tasks, activity or fictional contacts. The onboarding form asks for the user's name, workspace name and avatar color, with a backup-restore alternative. The app remains frontend-only: profiles are local records, not online accounts.

## Review and changes

| Area | Result |
| --- | --- |
| First visit | In-memory setup state only; no automatic localStorage write or sample seeding |
| Profile setup | Validated name/workspace/color; one current profile and no work records |
| Existing workspaces | Open directly, preserving all records and identifiers |
| Backup restore | Available before onboarding as well as in Settings; validated and confirmed |
| Dashboard | Real zero totals, no-data charts, a getting-started explanation and working project creation |
| Projects | Empty-state create action, real forms, search, archive/restore and confirmed deletion |
| Tasks | New forms default to the current profile; explicitly unassigned edits remain unassigned |
| My Tasks | Direct New task action when an active project exists; project-creation guidance otherwise |
| Profiles | No fictional users are generated. Existing/imported profiles can be renamed, and unused ones removed; referenced profiles are protected |
| Workspace clearing | Confirmed removal of work and other profiles, retaining the current profile/preferences; no sample restoration |
| Copy | Removed demo reset/footer copy and placement-preparation metadata; renamed the internal placeholder component to EmptyState |
| Test data | Historical records moved to `scripts/fixtures/`, explicitly loaded by regression tests only |
| Bundles | Production check rejects known historical sample strings and demo UI labels |

Useful search hints, missing-record recovery, empty-state explanations and storage warnings remain. There are no login, invitation, online-status or synchronization controls implying a backend that does not exist.

## First-time and returning-user workflow

```mermaid
flowchart TD
    Open[Open a TaskFlow URL] --> Read[Read taskflow.workspace]
    Read -->|Valid existing snapshot| Existing[Restore existing records and preferences]
    Read -->|No snapshot| Setup[Show profile and workspace setup]
    Read -->|Invalid or unreadable| Protected[Preserve saved bytes and show recovery notice]
    Protected --> Setup
    Setup --> Form[Enter name workspace and avatar color]
    Setup --> Import[Choose an existing JSON backup]
    Form --> Validate[Validate required fields and workspace]
    Validate -->|Invalid| Feedback[Show errors and focus invalid field]
    Feedback --> Form
    Validate -->|Valid| Empty[Personal profile with empty projects and tasks]
    Import --> Check[Validate format version and references]
    Check --> Confirm[Confirm replacement]
    Confirm --> Existing
    Empty --> Create[Create a project and your own tasks]
    Existing --> Work[Continue your saved work]
    Create --> Work
    Work --> Backup[Export a backup in Settings]
```

Setup is a gate in `AppShell`, so a fresh deep link cannot expose an invented profile or create records before setup. After setup or import, the originally requested route renders. Visiting `/` still redirects to Dashboard. No separate authentication or onboarding server route is needed.

## Persistence and compatibility

The storage key remains `taskflow.workspace` and the envelope remains `schemaVersion: 1`. `settings.onboardingComplete` is additive:

- New pending workspaces have `false`, with a valid private in-memory identity so existing selectors remain safe. This identity is not shown as a configured profile or automatically written on a first visit.
- Successful setup sets the entered profile/name/color, workspace name and flag atomically. There are still zero projects, tasks or activity records.
- A valid old workspace or backup **missing the flag defaults to complete**. Its records are not deleted, renamed, reassigned or rewritten merely by loading it. A subsequent legitimate save includes the new flag.
- A present flag must be boolean. Normal field, ID, date and relationship validation continues to apply.
- Other actions are blocked while setup is pending. Repeating setup on an already configured workspace is rejected; existing identities are edited in Settings.

There is no automatic sample-data deletion based on IDs, names or timestamps. A record that originated as a sample may have been edited or referenced by user work. Keeping it is safer than guessing. The current profile and workspace name remain editable in Settings. Other saved profiles have rename controls, usage explanations and confirmed removal only when unreferenced. No new fictional profiles are created.

```mermaid
flowchart LR
    Old[Version-one snapshot without setup flag] --> Validate[Validate all existing entities]
    Validate --> Complete[Default onboardingComplete to true in memory]
    Complete --> Keep[Keep profiles projects tasks assignments and activity]
    Keep --> Display[Render existing workspace]
    Display --> Edit[User explicitly edits data or preferences]
    Edit --> Save[Save validated snapshot with additive flag]
```

## Actions and data flow

```mermaid
flowchart TD
    UI[Setup or existing page forms] --> Action[Zustand action]
    Action --> Gate{Setup complete or setup action?}
    Gate -->|No| Error[Return actionable error without mutation]
    Gate -->|Yes| Candidate[Build candidate entities and relationships]
    Candidate --> Validate[Whitelist and validate full workspace]
    Validate -->|Invalid| Error
    Validate -->|Valid| Storage{Storage state permits saving?}
    Storage -->|Saved or unsaved| Write[Try to save versioned snapshot]
    Write -->|Success| Saved[Mark snapshot saved]
    Write -->|Quota or write failure| Notice[Mark snapshot unsaved with retry warning]
    Storage -->|Invalid unreadable or temporary| Preserve[Keep original saved bytes untouched]
    Saved --> Memory[Publish data and persistence status together]
    Notice --> Memory
    Preserve --> Memory
    Memory --> Views[Refresh profile lists dashboard and charts]
    Notice --> Retry[User retries saving latest state]
    Retry --> Write
```

The “saved” persistence status on a genuinely empty first visit means there is no storage error; there is no fabricated durable workspace at that point. The first ordinary write occurs after valid setup. If that write fails, the completed setup remains usable in memory with an unsaved warning and retry control. If the preexisting storage is invalid/unreadable or the user has chosen temporary mode, setup does not overwrite it. Explicit confirmed import or empty-workspace recovery is required to replace those saved bytes.

New task forms use `currentUserId` only when creating a task. Editing a task whose assignee is `null` keeps it unassigned. Imported assignments and activity actor IDs remain intact. The domain action still supports explicit unassigned records; no automatic reassignment is performed on load.

## Clear and restore workflow

```mermaid
sequenceDiagram
    actor User
    participant UI as Settings
    participant Store as Zustand
    participant Disk as localStorage
    User->>UI: Export JSON backup
    UI-->>User: Download validated complete snapshot
    User->>UI: Clear workspace
    UI-->>User: Explain deletion and retained profile/preferences
    alt Cancel
        User->>UI: Cancel
        UI-->>User: Keep all work unchanged
    else Confirm
        User->>UI: Confirm clear
        UI->>Store: Empty projects tasks activity and other profiles
        Store->>Disk: Save current profile and preferences with empty work
        Store-->>UI: Display empty states without reseeding
    end
    User->>UI: Import saved backup
    UI-->>User: Validate and request replacement confirmation
    User->>UI: Confirm replacement
    UI->>Store: Restore the validated complete workspace
    Store->>Disk: Save restored snapshot or show unsaved warning
```

A static application deployment does not synchronize or centrally reset browser data. Localhost, production and Vercel preview domains each have independent storage. Clearing browser/site data can remove work, so exports remain the backup and transfer path.

## Verification and screenshots

`npm run verify` passed **184 tests**, TypeScript checking, a production build and production artifact checks. Ten new onboarding/compatibility tests exercise fresh no-write initialization, invalid setup, successful persistence, useful empty pages, non-destructive old snapshot/backups, protected corrupt/unreadable storage, quota/retry, personal assignment defaults, clear semantics and flag validation. Existing workflow tests now opt into historical test fixtures explicitly instead of depending on application sample seeding.

The browser run uses the local production preview and isolated Chrome profiles. It covers first-time setup, immediate/reloaded profile state, empty/recovery pages in both themes at 320/375/768/1024/1440 pixels, creation from My Tasks, personal assignments, editing unassigned tasks, native pointer/keyboard Kanban moves, real charts, native JSON export/import and cancellation, old workspace byte preservation, saved-profile rename/removal guards, quota/retry, corrupt-data recovery and clear confirmation.

README images are refreshed from this build. Onboarding and the empty dashboard show the true first-visit experience. The other images contain records created manually through the UI by the verification flow; they are not application defaults. Historical [production verification](live-verification.md) describes the previous release and is retained as historical evidence rather than a claim that its seeded-record URLs still exist in new workspaces.

Physical-device touch, Safari/Firefox and exhaustive assistive-technology audits remain separate checks. No dependencies, account service, database or automatic device synchronization were added.

After application commit `898947b` was pushed, the live Vercel HTML matched the verified local build. Live isolated Chrome smoke checks passed responsive/system-dark onboarding, profile setup, project creation, default personal assignment through My Tasks, task reload persistence, all primary route patterns, actual project/task deep links, missing-record recovery and byte-for-byte legacy snapshot preservation. No application exceptions occurred. The screenshot provenance remains the local production build as described above.
