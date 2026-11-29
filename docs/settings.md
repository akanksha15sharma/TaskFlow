# Settings

`/settings` now provides profile editing, workspace preferences, immediate theme selection, JSON backup export/import and confirmed demo reset. It uses existing Zustand actions, validation, persistence notices, buttons, feedback and the native modal. No new dependencies were installed.

## Components and layout

Sections use the existing card styling and a readable maximum width. Controls fill the available width, action buttons wrap on small screens, and semantic colors support light and dark themes. Every input has a visible label. Existing modal behavior handles Escape, focus containment and restoration, with Cancel initially focused.

```mermaid
flowchart TD
    Route[Settings route in AppLayout] --> Page[SettingsPage]
    Page --> Feedback[Shared FeedbackMessage]
    Page --> Profile[ProfileForm]
    Page --> Preferences[PreferencesForm]
    Page --> Theme[Appearance theme select]
    Page --> Data[WorkspaceData]
    Profile --> Section[Shared SettingsSection]
    Preferences --> Section
    Theme --> Section
    Data --> Section
    Data --> Confirm[WorkspaceConfirmation]
    Confirm --> Modal[Shared ModalDialog]
    Data --> Download[Backup download service]
```

`SettingsPage` subscribes to workspace data and owns feedback. Profile and preference forms own only unsaved drafts and save explicitly. Their keys reflect the saved values, so importing or resetting data refreshes the form values. Theme is controlled directly by shared state and applies immediately. `WorkspaceData` owns file-reading status and the validated pending replacement; it does not store drafts in Zustand.

## Profile, preferences and validation

| Control | Rules and effect |
| --- | --- |
| Display name | Trimmed, required, maximum 80 characters; `updateUser` regenerates initials while keeping the user ID and assignment relationships |
| Avatar color | One of indigo, blue, emerald, amber or rose |
| Workspace name | Trimmed, required, maximum 80 characters; displayed in the desktop navbar |
| Default project task view | List or Kanban board; used when the URL has no valid explicit `view` |
| Theme | Light or dark; same `setTheme` action as the navbar |

These are the practical workspace preferences for this increment. They do not introduce accounts, team administration or server synchronization.

HTML constraints provide basic form feedback; `parseWorkspace` remains the authoritative runtime validator for every store mutation and import. Invalid values return an error without mutating data or writing storage. Record IDs, dates, enums, initials and all entity references are validated. Whitelisted reconstruction drops unknown properties instead of merging arbitrary JSON into state.

`settings` now includes `workspaceName` and `defaultTaskView`. Missing fields in existing version-one snapshots receive `My workspace` and `list`, respectively. Explicit invalid values are rejected. The schema envelope stays version one because this is a backward-compatible additive extension; older projects/tasks remain intact.

```mermaid
flowchart LR
    Draft[Local form draft] --> Submit[Save profile or preferences]
    Submit --> Action[updateUser or updateSettings]
    Action --> Validate[Validate complete candidate workspace]
    Validate -->|Invalid| Error[Return error; keep data unchanged]
    Validate -->|Valid| State[Publish normalized Zustand data]
    State --> Storage[Existing persistence service]
    State --> UI[Navbar, avatars and task views recompute]
    Theme[Theme select or navbar toggle] --> Action
    State --> Tokens[Apply theme to document]
```

Project task rendering and its toolbar both call `resolveTaskView`. `?view=list` or `?view=board` wins over the stored default; missing or invalid view parameters use the preference. The toolbar continues to write explicit view choices to the URL. My Tasks always remains a list. Existing filter choices are unaffected.

## Backup format and import workflow

Exports contain all users, projects (including archived projects), tasks, activity and preferences. They contain no actions, derived statistics, filters or dialog state. The download is named `taskflow-backup.json`, uses `application/json`, and releases its object URL after the browser has had time to consume it.

The JSON format is the same envelope used by localStorage:

```json
{
  "schemaVersion": 1,
  "data": {
    "users": {},
    "projects": {},
    "tasks": {},
    "activities": {},
    "settings": {}
  }
}
```

This snippet describes the shape only; an actual valid backup must include a valid current user and settings. Use Export JSON to produce a complete backup.

Import accepts a selected JSON file up to 5 MB. File extension/MIME hints assist file selection; content validation decides validity. The size is checked before reading and again at the parsing boundary. Invalid JSON, unsupported versions, malformed entities and dangling references are rejected before a replacement is offered. The shared `parseWorkspaceSnapshot` decoder validates persisted envelopes and imported files. `parseWorkspaceBackup` adds the file-only size guard; locally saved snapshots remain reloadable above that guard. See [quality review](quality-review.md).

```mermaid
sequenceDiagram
    actor User
    participant UI as WorkspaceData
    participant Parser as Shared backup validator
    participant Store as Zustand
    participant Storage as localStorage
    User->>UI: Select JSON file
    UI->>UI: Check file size and read text
    UI->>Parser: Parse versioned backup and validate entities
    alt Invalid backup
        Parser-->>UI: Error
        UI-->>User: Show error; keep current workspace
    else Valid backup
        Parser-->>UI: Normalized candidate
        UI-->>User: Show replacement confirmation and counts
        alt Cancel or Escape
            User->>UI: Cancel
            UI->>UI: Discard candidate without writes
        else Confirm replacement
            User->>UI: Replace workspace
            UI->>Store: replaceWorkspace(candidate)
            Store->>Store: Revalidate candidate
            Store->>Storage: Save complete replacement
            Store-->>UI: Publish data and persistence status
            UI-->>User: Refreshed forms and import feedback
        end
    end
```

Import replaces the whole workspace rather than merging IDs. The confirmation states the consequences and shows the incoming workspace name and project/task/user counts. Cancel, close or Escape leaves the current state and storage untouched. Import adopts the backup's profile, current user, theme and preferences. Existing routed pages resolve the imported data normally.

`replaceWorkspace` validates again at the store boundary and saves through `saveWorkspace`. Explicit confirmed import, like reset, is allowed to replace an invalid preserved snapshot or end a temporary session. If saving fails, the new workspace remains available in memory with an unsaved warning and retry support. Ordinary profile/preference edits retain the existing protection against overwriting unreadable or invalid saved data.

## Reset and persistence

Reset opens the same confirmation component, explaining that all projects, tasks, users, activity and preferences will be replaced. Cancel does nothing. Confirmation calls the existing `resetDemoData`; demo dates are generated relative to the current clock. The profile, workspace name and default view return to seed defaults, with the theme determined by the store's initial seed-theme choice. A failed write still leaves a working demo session and displays unsaved feedback.

```mermaid
flowchart TD
    Open[Open Settings] --> Edit[Edit profile or preferences]
    Open --> Theme[Choose theme immediately]
    Open --> Export[Export current workspace]
    Open --> Import[Read and validate backup]
    Open --> Reset[Request demo reset]
    Import --> Confirm[Replacement confirmation]
    Reset --> Confirm
    Confirm -->|Cancel| Open
    Confirm -->|Confirm| Replace[Replace or reset workspace]
    Edit --> Commit[Validated store action]
    Theme --> Commit
    Replace --> Save[Save using shared persistence service]
    Commit --> Save
    Save -->|Success| Saved[Saved workspace and updated UI]
    Save -->|Storage failure| Session[Keep session data and show retry notice]
```

## Files

| File | Purpose |
| --- | --- |
| `src/pages/SettingsPage.tsx` | Route orchestration, theme and feedback |
| `src/features/settings/SettingsForms.tsx` | Profile/preference drafts and shared section |
| `src/features/settings/WorkspaceData.tsx` | File validation, pending import and destructive confirmations |
| `src/services/workspaceDownload.ts` | Browser JSON download and object-URL cleanup |
| `src/services/storage.ts` | Shared serialization and backup parsing |
| `src/lib/validation.ts` | Settings defaults and runtime validation |
| `src/store/createTaskFlowStore.ts` | Extended preferences and validated replacement action |
| `src/features/tasks/taskFilters.ts` | Default/URL view resolution |
| `scripts/test-settings.mjs` | Settings regression tests |

## Verification

Verification result: all 154 tests passed, including 17 Settings tests. The TypeScript-checked production build also passed. Run `npm run test:settings`, `npm test` and `npm run build`. The 17 Settings tests cover rendered controls, normalized profile edits, atomic invalid changes, saved preferences, theme state, actual project board/list rendering, URL precedence, legacy backups, full export round-trip, rejected input, replacement, confirmation rendering without mutation, reset, storage failure/retry, invalid-data recovery and the download adapter's filename/content/URL cleanup.

Tests use actual store actions, server-rendered React routes, memory routing and a browser API stub for download. They do not prove native file selection/download, mounted form interactions or modal focus. A subsequent [live production run](live-verification.md) verified actual file export/import, profile/preferences, themes, invalid-import recovery and reset confirmation in isolated Chrome; exhaustive modal-focus and physical-device checks remain separate.

Local browser checklist:

- Save a profile and workspace name; verify initials/names in task views and the navbar, then reload.
- Try empty or whitespace-only names and verify rejection. Change theme through Settings and the navbar in both directions.
- Choose default Board; open a project task URL without `view`, then explicitly select List. Check My Tasks still uses its list.
- Export, change the workspace, import the backup, cancel once, then confirm. Verify archived projects, assignments, activity and preferences survive reload.
- Try malformed JSON, an unsupported version, invalid references and an oversized file; confirm no workspace changes.
- Cancel reset with Cancel, Escape and close, then confirm a reset. Check demo records and saved preferences.
- Check mobile widths, both themes, keyboard navigation, dialog focus and persistence notices when storage is unavailable.

Interview explanation: “Settings separates local form drafts from saved workspace facts. Every action passes through the same validator and persistence service. Import stages a validated snapshot for confirmation, then replaces the workspace atomically. Task URLs override the saved default view, so shared links remain predictable.”
