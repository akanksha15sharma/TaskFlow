# Workspace profile

The desktop sidebar and mobile drawer use the same `WorkspaceProfile` component. It replaces the old “Frontend demo” footer with the current profile's initials avatar, name, workspace name and a keyboard-accessible settings shortcut.

## State and update workflow

The component subscribes directly to two Zustand selectors: `data.settings.workspaceName` and `data.users[data.settings.currentUserId]`. It keeps no duplicate profile state. Editing the display name or avatar color in Settings updates the current user; saving workspace preferences updates the workspace name. Both profile surfaces immediately render the changed values. Selecting a different current user through existing store actions or importing another workspace resolves the new current user from the same selector.

```mermaid
flowchart TD
    Shortcut[Sidebar or drawer settings shortcut] --> Settings[Existing Settings route]
    Settings --> Profile[Save display name and avatar color]
    Settings --> Preferences[Save workspace name]
    Profile --> UserAction[Zustand updateUser action]
    Preferences --> SettingsAction[Zustand updateSettings action]
    UserAction --> Validate[Validate updated workspace]
    SettingsAction --> Validate
    Import[Confirmed workspace import or clear] --> Validate
    Validate -->|Valid| State[Publish updated Zustand data]
    Validate -->|Invalid| Feedback[Show validation feedback and retain data]
    State --> Sidebar[Desktop workspace profile]
    State --> Drawer[Mobile workspace profile]
    State --> Navbar[Workspace name in desktop navbar]
    State --> Storage[Save taskflow.workspace locally]
    Storage --> Reload[Restore validated workspace after reload]
    Reload --> State
```

The settings shortcut remains a real `/settings` link with an accessible name and visible focus indicator. The drawer passes an explicit close callback, so its shortcut closes the drawer even when the user is already on Settings. The shortcut uses the shared button styling and a decorative settings icon.

## Presentation and scope

- The avatar uses the saved initials and one of the existing five avatar colors, with matching light/dark styles. The visible profile name supplies its accessible identity, so decorative initials are hidden from assistive technology.
- Names shrink and truncate within the footer; native title text exposes the full names without stretching the navigation. The avatar and settings target retain their size.
- Both footers use the same component and store subscriptions, including when the mobile drawer is closed or reopened.
- “Frontend demo” is removed from both navigation footers. Actual empty/error states and useful input hints remain. “Clear workspace” is a confirmed operation that removes work while retaining the current profile and preferences. New workspaces use [personal onboarding](personal-workspace.md), without sample records.

This is a local workspace profile, not an authenticated account. There is no new login, online status, server synchronization, profile-photo upload or membership management. Existing localStorage warnings and Settings descriptions continue to explain the persistence boundary.

## Verification

The regression suite checks both footer instances after profile/workspace edits, current-user switching, saved-state restoration, workspace replacement, escaped names and workspace clearing. Mounted browser checks complement the rendered-route tests by saving the existing Settings forms, observing immediate footer updates, checking the mobile shortcut on the current route, and reloading the saved workspace.

Responsive browser checks cover narrow and desktop widths, both themes, long names, and short navigation windows. The full `npm run verify` command checks the test suite, TypeScript production build and production artifacts. No dependencies or storage schema changes are needed.

The original workspace-profile verification on 29 November 2026 passed **174 automated tests**, along with TypeScript, the production build and production artifact checks. Mounted Chrome verification passed Settings edits without reload, persistence after reload, keyboard shortcut/focus, drawer closure on the existing Settings route, confirmed import/current-user replacement and reset. Long 80-character profile/workspace names were checked at widths 320, 375, 768, 1024 and 1440 in both themes, including a 500 px-high desktop window, with no page or footer overflow. The avatar retained its 40 px size and the settings shortcut met the 44 px minimum target size. No browser exceptions occurred. These checks used the local production preview; they do not certify physical-device or cross-browser accessibility behavior.

The personal-workspace release passes 184 tests and additionally checks onboarding, legacy compatibility and clear semantics. See [current results](personal-workspace.md).
