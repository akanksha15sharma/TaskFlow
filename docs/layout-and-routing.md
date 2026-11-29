# Application layout and routing

This records the initial layout increment. The subsequent [quality review](quality-review.md) adds recoverable route errors, lazy-import fallback, pending navigation feedback and responsive/accessibility refinements. The subsequent [data layer](data-and-state.md) owns theme persistence, and [Projects](projects.md) now renders real records and enforces missing-project recovery. The later [Tasks](tasks.md), [Dashboard](dashboard.md), and [My Tasks](my-tasks.md) guides document the live business pages. [Settings](settings.md) is also live. The rest of this document records the original layout increment. The earlier preview IDs described below have been replaced by actual project links.

Status: responsive shell, theme preference, and placeholder routes implemented. Project/task management remains unimplemented.

The current sidebar/drawer [workspace profile](workspace-profile.md) shows saved user initials, avatar color, profile name and workspace name with a settings shortcut. It replaces the old “Frontend demo” footer; the shared component reacts directly to Zustand changes.

## What is available

- Desktop sidebar and sticky top navbar following the wireframe's shared workspace layout.
- Mobile navigation drawer below 1024px, using the same navigation definitions as the sidebar.
- Light/dark theme toggle in the navbar, now saved inside the versioned `taskflow.workspace` settings record. The earlier `taskflow.theme` key is a first-seed fallback only.
- Every planned page route, with explicit placeholder content and working preview links.
- Nested project Overview/Tasks navigation, breadcrumbs, active navigation, and a not-found page.
- Skip link, labeled navigation, visible keyboard focus, and a single main landmark/page heading.

Placeholder cards occupy the content areas described in the wireframes. Dashboard metrics use dashes rather than invented counts. Search, editing, CRUD forms, and assignment interfaces are not implemented; the underlying data/actions are now available through the data layer. The Settings page remains a placeholder; the navbar provides the working theme control.

## Component hierarchy

```mermaid
flowchart TD
    App --> Router[RouterProvider and route configuration]
    Router --> Shell[AppShell]
    Shell --> Sidebar
    Shell --> Navbar[TopNavbar]
    Sidebar --> Links[Shared NavigationLinks]
    Navbar --> Mobile[MobileNavigation]
    Mobile --> Links
    Navbar --> Theme[ThemeToggle]
    Shell --> Main[Main content and Outlet]
    Main --> Pages[Placeholder pages]
    Pages --> Header[PageHeader]
    Pages --> Cards[PlaceholderSection and Card]
    Main --> Project[ProjectLayout]
    Project --> Tabs[Overview and Tasks links]
    Project --> Nested[Nested Outlet]
    Nested --> Overview[ProjectOverviewPage]
    Nested --> Tasks[ProjectTasksPage]
```

`AppShell` owns the persistent sidebar, navbar, and content region. An `Outlet` renders the matched page inside that shell, so navigation does not recreate the surrounding workspace. `ProjectLayout` adds a second outlet for its Overview and Tasks children.

`NavigationLinks` reads one shared list in `navigation.ts`, so mobile and desktop destinations stay consistent. `PageHeader` handles titles, descriptions, optional breadcrumbs, and the browser tab title. `PlaceholderSection` and the local Card primitives keep page content consistent without implementing business features.

## How routing works

`App.tsx` creates one browser router from `appRoutes` in `src/app/router.tsx` and renders it through `RouterProvider`. The router uses browser history and matches the current URL against the route objects. Tests use the same route objects with a memory router.

```mermaid
flowchart LR
    Click[Click a navigation link] --> URL[Router updates URL and history]
    URL --> Match[Match route configuration]
    Match --> Shell[Keep shared AppShell]
    Shell --> Outlet[Render page in Outlet]
    Outlet --> Active[Update active links and page title]
    Back[Browser Back or Forward] --> URL
    Direct[Open a direct URL] --> Match
```

Use `Link` for navigation and `NavLink` when the current URL should automatically mark a link active. The project Overview tab uses exact matching, so it does not remain selected on the Tasks route. Task details highlight the Projects section with a section-current link because their URL starts with `/tasks/`.

The root index route uses a small redirect loader returning `replace('/dashboard')`; this avoids leaving an extra root entry in browser history. There are no data-fetching loaders. Query parameters are accepted but do not enable filters or board mode yet.

### Route map

| URL | Rendered page |
| --- | --- |
| `/` | Redirect to `/dashboard` |
| `/dashboard` | Dashboard placeholder |
| `/projects` | Projects placeholder |
| `/projects/:projectId` | ProjectLayout + overview placeholder |
| `/projects/:projectId/tasks` | ProjectLayout + task-list/board placeholder |
| `/tasks/:taskId` | Task-details placeholder |
| `/my-tasks` | Personal-task placeholder |
| `/settings` | Settings placeholder |
| Any unmatched path | Not-found page within the shared shell |

For a connected preview, navigate Projects → Preview project layout → Tasks → Preview task details. These links use the ID `preview` only to explore the layout; they do not create records.

Dynamic IDs are read with `useParams`, escaped by React when displayed, and URL-encoded when constructing project links. All matching project/task IDs currently render placeholders. Missing-entity validation will be added with the data layer; it would be misleading to claim a record exists or is missing before that layer is implemented.

Production hosting must rewrite unknown document requests to `index.html` so refreshing a nested route loads the application. The client then determines whether it is a valid page or the not-found route. Vite handles SPA fallback during local development.

## Responsive behavior and accessibility

At widths of 1024px and above, the sidebar is visible and the mobile menu trigger is hidden. Below that breakpoint, the sidebar is hidden and the trigger opens a native modal `dialog` styled as a left drawer. The native dialog supplies modal focus behavior and makes the background inert in supported browsers.

The drawer closes when a link is selected, Close is pressed, Escape cancels the dialog, the backdrop is clicked, the pathname changes, or the viewport crosses into the desktop breakpoint. Its open state is local React state. Background scroll is locked while open and restored during cleanup, including unmounting and resizing.

Page cards stack on smaller screens; dashboard summary cards expand to two and then four columns as space permits. Content containers use `min-width: 0`, wrapping text, and constrained widths to accommodate long labels and IDs. Buttons provide a minimum 44px touch height. Reduced-motion preferences disable transitions.

On pathname changes, the main landmark receives focus and the viewport resets to the top. The page header updates the browser title. A skip link gives keyboard users a direct path past repeated navigation.

## Theme workflow

1. Read a saved value, accepting only `light` or `dark`.
2. If absent or invalid, use the OS preference at startup.
3. Apply the root `.dark` class and `color-scheme` before React mounts.
4. On toggle, update root styling, save the preference, and update the Zustand state.
5. If saving fails, retain the theme for the session and display a brief storage notice.

Theme tokens style the shell and all placeholder cards together. Once the app is open, the current theme stays fixed until the user changes it; live OS-theme changes and multi-tab preference synchronization are outside this increment.

## Files to understand first

| File or folder | Purpose |
| --- | --- |
| `src/app/router.tsx` | Shared route tree and root redirect |
| `src/app/App.tsx` | Browser router instance and provider |
| `src/components/layout/` | Shell, sidebar, navbar, mobile drawer, page header, theme toggle |
| `src/components/shared/PlaceholderSection.tsx` | Reusable placeholder content |
| `src/components/ui/` | Local Card, Button, and SVG Icon primitives |
| `src/pages/` | All routed placeholder pages |
| `src/lib/theme.ts` | Validated preference loading, root styling, safe storage writes |
| `src/store/useTaskFlowStore.ts` | React hook and browser workspace store; see the data guide |
| `scripts/test-layout.mjs` | Repeatable routing, rendering, and theme checks |

The only added dependency is `react-router` 7.18.6, with its exact installed resolution in `package-lock.json`. Its main package provides the route/link APIs; `react-router/dom` provides the browser RouterProvider integration. Test code uses Node's built-in test runner, React's server renderer, and the existing Vite APIs; no additional testing dependencies were installed.

## Run and test

```bash
cd ~/Documents/TaskFlow
npm run dev
npm test
npm run build
```

`npm test` performs in-process checks of all planned routes, root replacement redirect, active links, project tabs, preview navigation, history back/forward, unknown-route recovery, escaped dynamic IDs, desktop/mobile link parity, theme storage and failure handling, and Tailwind compilation. It uses the real shared route configuration and renders the actual components. Theme action tests use small browser-storage/root-style test doubles.

Layout-increment verification on 2026-11-28: all 12 original automated tests passed, as did the build. The three preference tests have since moved to the data suite; nine layout tests remain. See the data guide for current verification.

The tests do not mount the application in a DOM or execute effects. They cannot verify drawer interaction, client focus behavior, page-title effects, live toggle rerendering, visual layout, or native browser history integration. Those require the browser checklist below. A DOM test dependency was attempted but its cached transitive packages were incomplete; it was not added to the project.

### Browser verification limits and checklist

The original implementation-stage browser attempt was blocked by sandbox socket restrictions. Subsequent [production verification](live-verification.md) used isolated Chrome outside the restriction to check all seeded routes, mobile navigation and five viewport widths in both themes. This later browser evidence supplements the implementation-stage tests; it is not a full accessibility or cross-browser audit.

On a local machine, verify:

- At 390px and 768px, the sidebar is hidden, the menu opens, content fits, and no horizontal page overflow occurs.
- At 1280px, the sidebar is visible and mobile navigation is hidden.
- In the mobile drawer, Tab/Shift+Tab remain inside, Escape/Close/backdrop dismiss it, focus returns appropriately, and background scroll is restored.
- Selecting mobile links closes the drawer; resizing to desktop while open also closes it.
- Sidebar links, project tabs, preview links, browser Back/Forward, and nested-route refresh work.
- The theme button updates every page immediately, its accessible label changes, and the preference survives a reload.
- The skip link, focus movement, page titles, and contrast work in both themes with no console errors.

## Interview explanation

“TaskFlow has one shared app shell and nested route outlets. The router swaps page content while keeping navigation in place. Desktop and mobile navigation share the same link definitions. Theme preference lives in Zustand, is saved locally, and is applied through semantic CSS tokens. Business pages are placeholders so the layout and navigation can be validated independently before adding project and task data.”

### Official references

- [React Router routing](https://reactrouter.com/start/data/routing)
- [NavLink active state](https://reactrouter.com/api/components/NavLink)

The implementation uses React Router's data-router API for the shared route configuration and index redirect, while keeping the actual pages entirely client-rendered.
