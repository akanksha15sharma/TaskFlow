# Settings

Settings manages your local profile, workspace preferences, appearance and browser-local data. It does not represent an authenticated account. First-time profile/workspace setup is handled by [personal onboarding](personal-workspace.md); valid existing workspaces continue to open directly.

## Components and state

```mermaid
flowchart TD
    Page[SettingsPage] --> Profile[ProfileForm]
    Page --> Saved[SavedProfiles when imported profiles exist]
    Page --> Preferences[PreferencesForm]
    Page --> Theme[Appearance select]
    Page --> Data[WorkspaceData]
    Data --> Download[Validated JSON download]
    Data --> Import[WorkspaceImport]
    Data --> Clear[Clear confirmation]
    Import --> Replace[Backup replacement confirmation]
    Profile --> Store[Validated Zustand actions]
    Saved --> Store
    Preferences --> Store
    Theme --> Store
    Clear --> Store
    Replace --> Store
    Store --> Views[Navbar sidebar drawer lists and charts]
    Store --> Persistence[Versioned localStorage and save status]
```

Profile and preference forms keep unsaved drafts locally and save explicitly. Saved values determine their React keys, so confirmed imports refresh the forms. WorkspaceProfile reads the current profile/workspace directly from Zustand; Settings saves update both navigation surfaces immediately. Theme selection controls the same saved setting as the navbar toggle.

## Profile and preferences

- Display name is required, trimmed and limited to 80 characters. Initials are derived from the saved name; the avatar uses one of the five existing colors.
- Workspace name is required, trimmed and limited to 80 characters.
- Default task view is List or Kanban. An explicit task URL view takes precedence.
- Theme is Light or Dark and applies immediately.

Other saved profiles are displayed only when retained from existing data or imports. They are local records, not collaborators with online accounts. Users can rename them without changing IDs, assignments or activity actor references. Remove is disabled while a task or activity uses the profile; the store independently enforces that protection. Removing an unused profile requires confirmation. The current profile cannot be deleted through these controls.

## Backups and clearing

Export downloads `taskflow-backup.json`, a readable `schemaVersion: 1` envelope containing the complete validated workspace. Import accepts JSON up to 5 MB, validates the version, fields and relationships, then stages a replacement confirmation. File reading is invalidated if the component unmounts, and Cancel never mutates the workspace. The same importer is available during onboarding so a returning user can restore without first creating a throwaway profile.

`replaceWorkspace` validates again at the store boundary. A confirmed import is explicitly allowed to replace invalid saved data or end a temporary session. If saving fails, imported data remains in memory with an unsaved warning. Ordinary edits retain protection against overwriting unreadable/invalid saved bytes.

**Clear workspace** replaces the former demo-reset operation. The confirmation explains that all projects, tasks and activity, plus other saved profiles, will be deleted. The current profile and workspace preferences remain intact. Cancel does nothing; confirmation calls `clearWorkspace`. It never regenerates sample records or changes the current identity to a fictional user. Failed writes leave clear feedback and an unsaved session state.

```mermaid
flowchart LR
    Request[Choose import or clear] --> Validate[Validate import if applicable]
    Validate --> Confirm[Explain exact replacement or deletion]
    Confirm -->|Cancel| Keep[Keep workspace unchanged]
    Confirm -->|Confirm| Apply[Apply validated store operation]
    Apply --> Save[Try saving the snapshot]
    Save -->|Success| Saved[Show success feedback]
    Save -->|Failure| Warning[Keep session result and show retry warning]
```

Backups, not automatic synchronization, transfer work between browsers and origins. A deployed code update does not delete user work. Clearing site storage can remove local data, so keep exported copies when needed.

## Verification

`npm run verify` passes 184 tests, TypeScript/build and production artifact checks. Settings regressions cover normalized profile edits, invalid mutation protection, default-view precedence, legacy backups, full export/import, format/reference rejection, clear semantics, quota/retry, invalid-data protection and the download adapter. Onboarding tests additionally verify old saved records are not rewritten on load and are never automatically discarded.

Mounted Chrome checks on the current local production build passed actual setup and Settings saves, native backup download/import and cancellation, persisted profile/workspace state, legacy-profile rename/removal guards, corrupt-data protection, quota/retry and confirmed clearing. The [personal workspace guide](personal-workspace.md) records full scope and limits. Physical-device, screen-reader and exhaustive cross-browser testing remain separate.


The [final completion review](final-architecture.md) records the current personal-workspace behavior and adds stale-read rejection and mutually exclusive import/clear confirmations. `prepareWorkspaceImport` validates a file without writing state; workspace changes during its asynchronous read require selecting the file again.
