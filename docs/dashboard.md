# Live dashboard

## Status

The dashboard is connected to the existing Zustand workspace. **Genuine Recharts 2.15.4 graphics are installed and active**, alongside statistics, readable distribution tables, project progress, upcoming deadlines, recent activity, and quick actions. The generated package lock includes the real chart dependencies.

Application source is now canonical; preparation templates and the one-time activation script have been removed. Run the project normally with `npm run dev`, or reproduce the installation with `npm ci`.

Automated checks cover actual SVG geometry, theme tokens and palette contrast, empty states, task-driven updates, and persistence. The subsequent [production browser verification](live-verification.md) checked chart dimensions across five widths in both themes, live table counts, SVG geometry and tooltip hover. The implementation-stage test descriptions below retain their original scope; they do not represent a complete contrast or assistive-technology audit.

## Dashboard content and scope

| Area | Implemented behavior |
| --- | --- |
| Statistics | Active project count, open tasks, completed tasks, overdue tasks |
| Status distribution | Counts and rounded percentages for To Do, In Progress, and Done |
| Priority distribution | Counts and rounded percentages for Low, Medium, and High |
| Project progress | Four most recently updated active projects with real completion values and overview links |
| Deadlines | First five unfinished tasks due today through day seven, sorted by due date |
| Activity | Latest six surviving workspace activities, including archived-project events, with project/task links |
| Quick actions | New project, New task in a selected active project, Browse projects |

Statistics and both distributions cover **all users' tasks in active projects**, rather than only the current user's tasks. Recent activity intentionally includes archived projects so archiving/restoration remains visible. Deletion uses the existing cascade rules; removed project/task activity is not fabricated or retained with broken references.

Panel limits affect displayed lists only. A five-task deadline panel or four-project progress panel never changes the statistics' denominator.

## Component structure

```mermaid
flowchart TD
    Dashboard[DashboardPage] --> Header[PageHeader]
    Header --> Quick[DashboardQuickActions]
    Quick --> ProjectForm[Existing ProjectFormDialog]
    Quick --> Picker[ProjectPickerDialog]
    Picker --> TaskForm[Existing TaskFormDialog]
    Dashboard --> Stats[DashboardStats]
    Dashboard --> Distributions[DistributionCharts]
    Distributions --> Tables[Shared accessible DistributionTable]
    Distributions --> Frame[ChartFrame / ResponsiveContainer]
    Frame --> Status[StatusDistributionChart / PieChart]
    Frame --> Priority[PriorityDistributionChart / BarChart]
    Dashboard --> Progress[DashboardProjectProgress]
    Progress --> Bar[Existing ProjectProgress]
    Dashboard --> Deadlines[DashboardDeadlines]
    Dashboard --> Activity[DashboardActivity]
    Activity --> Shared[Shared ActivityList with optional context links]
```

`DashboardPage` subscribes to the stable `state.data` reference and the existing `useToday` hook. A memoized `selectDashboardContent` builds the display model from those inputs. The store itself does not gain duplicate statistics, chart arrays, or dashboard-specific persistence.

Presentation components receive their data through props. Existing progress displays, task date/priority labels, forms, dialogs, navigation, and activity rendering are reused. ActivityList's optional project/task context links are enabled on the dashboard; existing project/task history views retain their original behavior.

## Calculations

| Result | Calculation |
| --- | --- |
| Active projects | Projects whose `archivedAt` is `null` |
| Total tasks | Tasks belonging to those active projects |
| Open tasks | To Do + In Progress, equivalently total minus Done |
| Completed tasks | Done tasks within active projects |
| Overdue tasks | Unfinished, dated tasks whose calendar date is before local today |
| Distribution count | Number of active-project tasks matching each status or priority |
| Distribution share | `round(category count / total active tasks × 100)`; 0% when total is zero |
| Project progress | `round(done tasks / total project tasks × 100)`; 0% for an empty project |

Task counts are authoritative. Shares are rounded independently and may sum to 99% or 101%; chart geometry uses raw counts, not rounded percentages.

The fresh demo workspace yields two active projects and seven active tasks: five open, two done, one overdue. Status distribution is 3/2/2; priority distribution is 2/2/3 for Low/Medium/High. Saved workspaces retain their real dates and changes rather than reseeding when the dashboard opens.

### Calculation workflow

```mermaid
flowchart LR
    Data[Validated workspace] --> Active[Select active projects and their tasks]
    Active --> Count[Status and priority counts]
    Count --> Stats[Totals and distribution shares]
    Active --> Project[Per-project completed / total]
    Active --> Dates[Unfinished, dated, today through day seven]
    Data --> Events[Latest surviving activity across workspace]
```

Date-only values are compared as validated calendar strings. Due today is not overdue; done and undated tasks are not overdue. Upcoming deadlines exclude completed, overdue, undated, and archived-project tasks. `useToday` triggers recalculation at local midnight and on window focus.

Project progress ordering uses the latest project timestamp and a deterministic ID tie-breaker. Recent activity sorts newest first with the existing deterministic ID tie-breaker. Deadline ordering retains the existing due-date, creation-time, and ID rules.

## Live data flow and quick actions

```mermaid
flowchart TD
    Edit[Project/task form, status select, or Kanban drop] --> Action[Existing Zustand domain action]
    Quick[Dashboard quick action] --> Forms[Existing validated shared forms]
    Forms --> Action
    Action --> Workspace[One workspace update plus persistence status]
    Workspace --> Storage[Existing localStorage adapter]
    Workspace --> Inputs[Dashboard data reference changes]
    Date[Local date refresh] --> Model[Memoized dashboard selectors]
    Inputs --> Model
    Model --> Panels[Stats, progress, deadlines, activity]
    Model --> Rows[Status and priority rows]
    Rows --> Charts[Stateless Recharts plots]
    Rows --> Tables[Readable distribution tables]
    Resize[ResizeObserver measures parent] --> Frame[ResponsiveContainer passes dimensions]
    Frame --> Charts
    Charts --> SVG[SVG sectors and bars]
    Theme[Root light/dark CSS tokens] -->|Style without changing counts| SVG
```

The dashboard does not make API calls or maintain its own task collection. Task completion through drag and drop, edits, deletion, project archive/restore, profile changes, and reloads all feed the same selectors.

New project opens the existing project form and navigates to the created overview. New task first opens a project chooser, then the existing task form, and navigates to the created task details. Only active projects can be selected. If the chosen project disappears or is archived before the form is opened, the chooser is shown again. The underlying store still validates project eligibility at submission.

When there are no active projects, New task is disabled with a helpful explanation, while New project and Browse projects remain available. Cancellation only discards local dialog state. Persistence failure or invalid saved data uses the existing workspace notice rather than falsely reporting a durable save.

## Final chart components

`DistributionCharts` composes two cards, each with an actual chart and a DistributionTable. `StatusDistributionChart` renders a doughnut using PieChart, Pie, and Cell. `PriorityDistributionChart` renders BarChart, axes, grid, and colored bars. Both accept their data and numeric dimensions as props, so a new count or parent measurement produces fresh geometry without local copies of task state.

`ChartFrame` uses ResponsiveContainer inside a reserved 240px-high, full-width parent with `minWidth=0`. Initial dimensions support deterministic first/server rendering; the library's ResizeObserver replaces them with measured parent dimensions in the browser. Frame overflow is contained before that first measurement, and the plot components return no SVG for zero, negative, or nonfinite dimensions. They render normally again once dimensions are positive.

CSS variables supply light/dark category fills, axes, grid, center text, and tooltip surfaces. Changing theme alters their inherited values without changing task counts or geometry. Animations are disabled to avoid motion and keep rendering deterministic. Zero-data cards show a no-tasks message and zero-valued tables rather than invented slices; an all-completed workspace has one genuine Done sector.

Each chart is a duplicate visual representation of its complete HTML table. The visual frame is hidden from the accessibility tree and the chart accessibility layer is disabled. Recharts' Pie also has an independent default focus stop, so `rootTabIndex={-1}` explicitly removes it. Tests verify that the hidden visuals introduce no `tabindex=0` stops; category names, counts, and shares remain readable without hover or color interpretation.

### Integration fixes and loading

- **Hidden Pie focus stop:** disabling the chart accessibility layer alone did not remove Pie's default tab stop. The explicit root tab index fixes the hidden-focus problem.
- **Transient/collapsed sizing:** shared frames contain the initial SVG, and plot guards prevent malformed output for nonpositive dimensions. Tests draw genuine SVGs at 240, 320, 480, and 720px widths and verify changing geometry and correct view boxes.
- **Startup bundle:** the dashboard route now uses React Router's lazy route module. Project/task routes do not eagerly load Recharts. The build produces separate dashboard and main chunks instead of the original oversized combined startup chunk. Route tests await lazy initialization just as the application does.

No model, action, or persistence schema changed for charts. They remain consumers of the existing dashboard view model.

## Responsive design and themes

Statistic cards expand from one to two to four columns. Distribution panels expand from one to two columns. The lower content stacks on small screens and splits into two columns on wide screens. Deadline rows wrap their status/priority/date metadata, project names wrap, and content containers can shrink without page-wide overflow.

The existing shell, Card/Button primitives, and semantic CSS tokens style all panels in both themes. `--chart-*` tokens define consistent light/dark category colors for table swatches and graphics. These colors supplement labels and counts. Tests confirm all six palette colors have at least 3:1 contrast against their card surface in both source theme palettes; native computed-color and visual checks remain separate.

## Files

| File/folder | Responsibility |
| --- | --- |
| `src/pages/DashboardPage.tsx` | Store/date subscription and memoized content composition |
| `src/features/dashboard/dashboardSelectors.ts` | Scope, distributions, bounded project/deadline/activity lists |
| `src/features/dashboard/DashboardStats.tsx` | Four live statistic cards |
| `src/features/dashboard/DashboardQuickActions.tsx` | Shared forms and active-project chooser |
| `src/features/dashboard/DashboardPanels.tsx` | Progress, deadlines, and activity panels |
| `src/features/dashboard/DistributionTable.tsx` | Accessible category counts and shares |
| `src/features/dashboard/DistributionCharts.tsx` | Active Recharts cards, frame, and dimension-aware status/priority plots |
| `src/app/router.tsx` | Lazy dashboard route; other pages avoid eager Recharts loading |
| `scripts/test-dashboard.mjs` | Runnable dashboard/store/render checks |
| `scripts/test-dashboard-charts.mjs` | Genuine SVG sizing/theme/empty-state/store-update tests |

## Testing

```bash
npm run test:dashboard
npm test
npm run build
```

Dashboard tests use real store actions, the actual page/components, existing quick-action submission functions, memory storage, and route rendering. Mutated data is restored into a fresh store for server-render checks, matching Zustand's server snapshot contract. Subscription assertions separately verify progress/totals change after an actual Kanban status action.

Coverage includes scope and counts, both distributions, readable panels, project progress, upcoming deadline links and date boundaries, archive/restore, priority changes/deletion, all-completed/empty/archived-only workspaces, list limits, safe project selection, quick-action form results, activity context links, and fresh persistence reads.

`npm run test:dashboard-charts` runs nine real Recharts checks: sectors/bars and readable tables, narrow/wide geometry, collapsed-size recovery, fluid frame markup, zero/archived-only data, all-completed data, store-driven changes and reloads, theme-preserving geometry, and source palette contrast. It is part of the main test command.

Verification on 2026-11-28: all **120 tests** passed, including the nine chart tests, 14 dashboard tests, and 97 existing domain/project/task/Kanban/navigation tests. TypeScript checking and the production build passed. The final build emits separate approximately 425KB main and 418KB dashboard chunks with no oversized-chunk warning. Recharts 2.15.4 package/lockfile resolution, Markdown links, and all three Mermaid diagram fences were checked.

Automatic-update tests subscribe to the real store, recompute the production dashboard selector after status/priority/create/delete actions, and render the actual chart components on every notification. They assert geometry changes, counts, and reload persistence. This verifies the update pipeline and genuine renderer; it does not mount React or execute ResizeObserver. The [live verification report](live-verification.md) supplements these tests with mounted workflow, tooltip and responsive sizing checks. Exhaustive computed contrast and assistive-technology checks remain separate.

### Browser checklist

1. Complete/reopen a task and check counts, status distribution, progress, deadlines, and history together.
2. Change priority, archive/restore a project, delete a task/project, and reload to check persisted results.
3. Create a project and a task from the dashboard; try validation errors and cancel drafts.
4. Resize from mobile through desktop, toggle both themes, inspect tooltips, and compare every graphic with its data table. Collapse/reopen the chart parent and verify recovery without a console error.
5. Check empty/all-completed workspaces, active-project eligibility, keyboard navigation, dialog focus, and no horizontal page overflow.

## Interview explanation

“The dashboard is a view over the existing workspace, not a second state store. It counts tasks only in active projects, derives progress from completion, and filters deadlines using local dates. Shared forms provide quick actions, while the same store updates refresh every panel. Charts and readable tables consume identical distribution data, so their calculations cannot drift apart.”

### Official references

- [Recharts ResponsiveContainer](https://recharts.github.io/en-US/api/ResponsiveContainer/)
- [Recharts PieChart](https://recharts.github.io/en-US/api/PieChart/)
