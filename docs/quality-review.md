# Application quality review

This review covers the shared application shell, routing, Projects and project overview, task list/details/forms, Kanban integration, My Tasks, dashboard charts/panels, Settings, validation and persistence. Core project/task workflows and the saved entity schema remain unchanged. No dependencies were added.

The review combines source inspection, real store/selector tests, server-rendered React routes, memory-router navigation, existing drag-sensor tests and production compilation. The original review did not include native-browser checks. A subsequent [live production verification](live-verification.md) used isolated headless Chrome outside the socket-restricted sandbox to cover responsive layouts and core interactions. It is still not a complete assistive-technology or physical-device audit; the table below retains the original review evidence and limits.

## Findings and fixes

| Finding | Fix | Evidence and limits |
| --- | --- | --- |
| Route errors could show the router's generic error page and lose useful navigation | Static error boundaries for feature routes and the shell; friendly recovery links and reload action; no raw exception details in the UI | Loader/404 failure tests exercise the actual router and successful recovery to Projects |
| A rejected lazy import left an empty routed area in the initial server-render test | `loadDashboardRoute` catches module-load rejection and returns an explicit recovery component; the error screen can render without the failed chunk | Injected import rejection exercises the production loading helper; native offline/deployment behavior still needs browser verification |
| Lazy navigation had no in-app progress feedback | Shared initial/pending status messages and `aria-busy` on main; existing page stays visible until navigation completes | Delayed-loader test verifies loading and completion states |
| Recovery pages lacked their own focus/title behavior | Error heading receives focus and sets a useful document title; reload text explains possible loss of unsaved changes | Output and routing tested; actual focus requires browser checks |
| Dense task rows switched to six columns before the content area had enough room | Delay the dense layout until `2xl`; retain labeled two-column rows at intermediate widths | Rendered class and Tailwind compilation checks; viewport measurements remain manual |
| Long imported names could stretch cards, dialogs or navigation | Shrinkable cards, page-wide emergency word wrapping, constrained modal heading and a non-shrinking close button | Source/style review and rendered routes; long-string screenshots remain manual |
| Short desktop windows could clip sidebar controls | Sidebar scrolls vertically when needed | CSS review; keyboard scroll check remains manual |
| Sidebar/drawer still said Personal workspace after a workspace rename | All three navigation surfaces now read the saved workspace name | Saved rename and rendered navbar/sidebar/drawer test |
| Settings validation errors appeared only in feedback above the forms | Invalid saves now show an alert inside the relevant form and move focus to that summary | Existing validation tests retained; mounted focus behavior remains manual |
| Empty dashboard deadlines gave an explanation without a next action | Add a Projects recovery link while retaining the explanation of excluded tasks | Empty-panel render/link test |
| Project cards repeatedly selected and sorted task lists only to count progress | Shared single-pass aggregate for Projects/dashboard; single-project stats count without sorting; delete counts are calculated only while confirmation is open | Aggregate equivalence and all progress regression tests |
| Every project action menu installed global document listeners even while closed | Outside-pointer/Escape listeners exist only while that menu is open and clean up on closure | Effect/code review; mounted pointer/Escape behavior remains manual |
| Date formatter construction repeated for every activity/date | Reuse module-level locale formatters | Existing date/activity render tests; no claimed runtime benchmark |
| Saved JSON included presentation whitespace | Persist compact JSON; keep readable formatted exports | Both formats round-trip to identical validated records |
| File-import size guard also rejected valid local snapshots on reload | Separate snapshot decoding from import-size checking; preserve common schema/entity validation | A real saved snapshot above 5 MB successfully restores; file import still rejects it |
| File reading could finish after leaving Settings | Invalidate pending read token when the component unmounts | Effect review; no writes occur during validation/staging |
| JSON syntax errors exposed engine-specific wording | Return a short, consistent invalid-JSON message | Parser regression test |
| Reduced-motion rules covered transitions but not CSS animations | Disable animation duration/repetition too | Compiled CSS check; native reduced-motion preference remains manual |
| Document description still described a scaffold | Replace with a description of the working application | Static document review |

Existing strengths were retained: explicit empty/missing-entity states, visible form labels, task/project field errors, skip link, keyboard alternatives to dragging, accessible chart data tables, shared theme tokens, safe corrupt-storage recovery, and dashboard code splitting. Synchronous local CRUD does not need artificial loading delays.

## Loading and error workflow

```mermaid
flowchart TD
    Navigate[Choose a route] --> Pending[Announce pending navigation]
    Pending --> Keep[Keep current page visible; mark main busy]
    Keep --> Load[Resolve route and lazy module]
    Load -->|Success| Page[Render page and clear pending state]
    Load -->|Module rejected| Chunk[Explicit chunk recovery component]
    Load -->|Loader or render error| Boundary[Nearest route error boundary]
    Chunk --> Recover[Explain failure and offer recovery]
    Boundary --> Recover
    Recover --> Projects[Browse Projects without resetting data]
    Recover --> Reload[Reload application to retry]
```

The ordinary error boundary is statically imported, so it is available even if the dashboard/Recharts chunk fails. The loader wrapper catches module loading errors only; runtime rendering failures remain the router boundary's responsibility. Unknown paths and missing project/task IDs continue to use their existing dedicated recovery pages.

## Performance techniques

```mermaid
flowchart LR
    Facts[Normalized Zustand data] --> Aggregate[One pass through projects and tasks]
    Aggregate --> Stats[Progress lookup by project ID]
    Stats --> Cards[Projects cards]
    Stats --> Dashboard[Dashboard progress]
    Menu[Closed action menus] --> Idle[No global pointer or key listeners]
    Menu -->|Opened| Listeners[Install listeners until closed]
    Facts --> Validate[Shared runtime validation]
    Validate --> Compact[Compact local snapshot]
    Compact --> Storage[localStorage]
    Validate --> Pretty[Readable JSON export]
```

Previously, each project statistic built and sorted a filtered task array. Rendering many cards multiplied that work. `selectAllProjectStats` builds all counts in O(projects + tasks), with O(projects) output space. `selectProjectStats` is O(tasks) and allocates only its counter object. The Projects page memoizes the aggregate by workspace data reference. Closed ProjectActions no longer calculate deletion totals or attach document listeners.

The dashboard retains its existing memoized content selector and separate chart chunk. Task/chart animations remain disabled where already configured. Formatters are reused rather than rebuilt for every row. Compact persistence removes unnecessary whitespace while exports stay readable. These are algorithmic/allocation improvements; no browser CPU, memory, Lighthouse or timing score is claimed.

Full-workspace validation and synchronous localStorage remain intentional simplicity tradeoffs for a small frontend project. List virtualization, incremental persistence and backend concurrency are outside this review. File import remains capped at 5 MB; local snapshot loading is constrained by browser storage availability/quota rather than the file guard. Very large exported workspaces can therefore exceed the import limit.

## Persistence boundary

```mermaid
flowchart TD
    File[Selected backup file] --> Size[Check 5 MB file limit]
    Size --> Decode[Shared versioned snapshot decoder]
    Local[Saved localStorage snapshot] --> Decode
    Decode --> Schema[Validate whitelisted entities and relationships]
    Schema -->|Invalid| Preserve[Preserve saved data and show recovery]
    Schema -->|Valid import| Confirm[Stage replacement confirmation]
    Schema -->|Valid saved snapshot| Restore[Restore workspace]
    Confirm -->|Confirmed| Replace[Replace through existing store action]
```

A successful local save must remain loadable even when its byte size exceeds the user-file import limit. `parseWorkspaceSnapshot` performs JSON, version and entity validation. `parseWorkspaceBackup` applies the additional file-size rule before calling that decoder. This fixes the reload inconsistency without removing import protection or weakening validation.

## Testing workflow

```mermaid
flowchart LR
    Inspect[Inspect shared and feature code] --> Reproduce[Add a focused regression case]
    Reproduce --> Fix[Apply minimal shared fix]
    Fix --> Focused[Run review tests]
    Focused --> Full[Run all existing and new tests]
    Full --> Build[TypeScript and production build]
    Build --> Docs[Record evidence and browser limits]
    Docs --> Browser[Local viewport, keyboard and device checks]
```

Final verification (29 November 2026): all **167 tests passed**, including 13 review regressions. The TypeScript-checked production build passed. A fresh development-server attempt still failed with `listen EPERM` on `127.0.0.1:5173`; no server was left running.

Commands: `npm run test:review`, `npm test`, `npm run build`. The review suite adds 13 regression tests: shell-level landmark/recovery, loader/lazy/404 failure recovery, pending navigation, initial status, page landmarks and unique control IDs, workspace-label consistency, responsive classes/styles, empty-state recovery, aggregate progress correctness, large-snapshot restore and compact/readable JSON parity. Existing feature tests remain part of the full suite.

Rendered markup and memory-router tests establish structure/state/navigation behavior. They do not replace mounted form events, computed CSS measurement, pointer/touch behavior, screen-reader output or visual regression testing. The download test uses browser API stubs; existing drag tests exercise actual sensors with synthetic events, not a physical device.

Additional browser/accessibility checklist (see the live report for checks already completed):

- Test 320, 375, 768, 1024, 1280 and 1536 px widths in both themes, plus 200% zoom and a short desktop window. Confirm no page-wide horizontal overflow; Kanban intentionally scrolls inside its labeled region.
- Use long unbroken project/task/profile/workspace names. Check cards, dense task rows, dialog titles, close controls and the sidebar.
- Navigate entirely by keyboard: skip link, drawer, project menus, task status controls, forms and destructive dialogs. Verify modal focus restoration and Escape behavior.
- Open/close the mobile drawer, follow links and cross the desktop breakpoint. Check body scroll unlocking and sensible focus after navigation.
- Throttle or block the dashboard chunk to inspect pending/loading and retry recovery. Check that unsaved-state warnings remain visible.
- Submit invalid Settings values and task/project drafts; confirm the error is announced and focus moves to useful feedback.
- Test empty active projects, no matching tasks, no deadlines, missing IDs, invalid JSON, import cancellation, storage denial/quota errors and reload recovery.
- Check chart tables with a screen reader, both theme contrast, reduced motion and physical mouse/touch/keyboard dragging.

Interview explanation: “I reviewed shared boundaries first because one fix can improve every feature. I added recoverable route loading/errors, fixed a persistence round-trip inconsistency, made layouts safer at intermediate widths, and replaced repeated sorting with one-pass counters. Regression tests cover the data and route behavior; the documentation explicitly separates that evidence from browser checks.”
