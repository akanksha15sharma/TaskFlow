# TaskFlow UI wireframes

Status: design only. These low-fidelity layouts describe intended content and interactions; they are not application implementation.

## Design conventions

- `[Action]` denotes a button; `v` denotes a select; underlined-style navigation is represented with plain labels.
- Desktop uses a shared sidebar. The active route is visually highlighted in the final UI.
- Sample values are illustrative; real counts are always derived from tasks.
- All pages support light/dark themes, labeled controls, visible focus, and keyboard navigation.

## 1. Dashboard — `/dashboard`

```text
+----------------+------------------------------------------------------+
| TaskFlow       | Dashboard                              [New project] |
|                | Your active work at a glance                         |
| Dashboard      +------------------------------------------------------+
| Projects       | Active projects | Open tasks | Completed | Overdue    |
| My Tasks       |        3        |     12     |     8     |    2       |
| Settings       +------------------------------------------------------+
|                | Upcoming deadlines                                  |
|                | Task                 Project       Due       Status  |
|                | Update resume        Placement     Today     To Do   |
|                | Practice arrays      Interview     Tomorrow  In Prog |
|                |                                   [View My Tasks]  |
|                +------------------------------------------------------+
|                | Recent activity                                     |
|                | You completed a task                    10 min ago  |
|                | You created a project                    1 hour ago |
| Demo workspace |                                                      |
+----------------+------------------------------------------------------+
```

Summary cards state their scope. Deadline items open task details; project names open project overview. No upcoming deadlines produces a helpful message and a link to My Tasks.

## 2. Projects — `/projects`

```text
+----------------+------------------------------------------------------+
| TaskFlow       | Projects                               [New project] |
| Dashboard      +------------------------------------------------------+
| Projects *     | Search projects [________________]  [Active       v] |
| My Tasks       +--------------------------+---------------------------+
| Settings       | Placement preparation    | Interview practice        |
|                | Resume and applications  | Coding and revision       |
|                |                          |                           |
|                | [======------] 50%       | [===---------] 25%        |
|                | 4 of 8 tasks done        | 2 of 8 tasks done         |
|                | Target: 20 Dec           | No target date            |
|                | [Open project] [More v]  | [Open project] [More v]   |
|                +--------------------------+---------------------------+
+----------------+------------------------------------------------------+
```

“More” contains Edit, Archive, and Delete for active projects; archived cards offer Restore and Delete. Keep menus separate from project links to avoid nested interactive controls. No projects shows “Create your first project”; no search matches offers “Clear search.”

## 3. Project overview — `/projects/:projectId`

```text
+----------------+------------------------------------------------------+
| Sidebar        | Projects / Placement preparation         [More v]    |
|                | Placement preparation                   [Edit]       |
|                | Resume, applications, and interview preparation      |
|                | [Overview] [Tasks]                                   |
|                +------------------------------------------------------+
|                | Progress: [======------] 50%       4 of 8 complete    |
|                | To Do: 2    In Progress: 2    Done: 4    Overdue: 1   |
|                | Target date: 20 Dec                                  |
|                +------------------------------------------------------+
|                | Upcoming project tasks                  [View tasks] |
|                | Update resume                  Today       To Do     |
|                | Practice introduction          Tomorrow    In Prog   |
|                +------------------------------------------------------+
|                | Project activity                                     |
|                | You updated the project description                  |
+----------------+------------------------------------------------------+
```

Archived projects show a prominent archive banner and Restore action. Read-only task links remain available, while editing actions are disabled with an explanation.

## 4. Project tasks — list view

Route: `/projects/:projectId/tasks?view=list`. Other filters also use URL search parameters.

```text
+----------------+------------------------------------------------------+
| Sidebar        | Placement preparation                    [New task]  |
|                | [Overview] [Tasks]                                   |
|                +------------------------------------------------------+
|                | Search tasks [__________________]  [List] [Board]    |
|                | [Status v] [Priority v] [Assignee v] [Due date v]     |
|                | Active filters: High priority                 [Clear] |
|                +------------------------------------------------------+
|                | Task           Status       Priority Assignee Due    |
|                | Update resume  [To Do v]    High     You      Today  |
|                | Mock interview [In Prog v]  High     Alex     22 Dec |
|                | Submit form    [Done v]     Medium   You      18 Dec |
+----------------+------------------------------------------------------+
```

Task titles open details. Status controls apply immediate validated updates. Due-date text includes an explicit Overdue label where applicable. Filters combine rather than replace each other.

## 5. Project tasks — Kanban view

```text
+----------------+------------------------------------------------------+
| Sidebar        | Placement preparation                    [New task]  |
|                | Search [____________] [Filters]     [List] [Board]   |
|                +-----------------+-----------------+------------------+
|                | To Do (2)       | In Progress (2) | Done (4)         |
|                +-----------------+-----------------+------------------+
|                | Update resume   | Mock interview  | Submit form      |
|                | High | You      | High | Alex     | Medium | You     |
|                | Due today       | Due 22 Dec      | Due 18 Dec       |
|                | [To Do       v] | [In Progress v] | [Done         v] |
|                +-----------------+-----------------+------------------+
|                | [Add task]      | [Add task]      | [Add task]       |
+----------------+-----------------+-----------------+------------------+
```

Column counts reflect the currently filtered tasks. “Add task” preselects that column's status. Empty columns remain visible. Status dropdowns provide the initial movement interaction; drag and drop is optional later work.

## 6. Task details — `/tasks/:taskId`

```text
+----------------+------------------------------------------------------+
| Sidebar        | Projects / Placement preparation / Update resume     |
|                | Update resume                         [Edit] [Delete] |
|                +--------------------------------+---------------------+
|                | Description                    | Status: To Do       |
|                | Add recent project experience  | Priority: High      |
|                | and review formatting.         | Assignee: You       |
|                |                                | Due: Today          |
|                |                                | Project: Placement  |
|                +--------------------------------+---------------------+
|                | Activity                                             |
|                | You changed priority to High            10 min ago   |
|                | You created this task                    1 hour ago  |
|                |                                [Open project tasks]  |
+----------------+------------------------------------------------------+
```

Edit opens the shared TaskForm with existing values. Activity is read-only. Unknown IDs show a missing-task page. Archived projects show an explanation and restore navigation instead of enabled edits.

## 7. My Tasks — `/my-tasks`

```text
+----------------+------------------------------------------------------+
| Sidebar        | My Tasks                                             |
|                | Assigned to you in active projects                   |
|                +------------------------------------------------------+
|                | Search [________________] [Project v] [Status v]     |
|                | [Priority v] [All deadlines v] [Due date sort v]      |
|                +------------------------------------------------------+
|                | Task           Project       Priority Due     Status |
|                | Update resume  Placement     High     Today   To Do  |
|                | Solve arrays   Interview     Medium   22 Dec  In Prog|
|                +------------------------------------------------------+
|                | 2 tasks match your filters                  [Clear]  |
+----------------+------------------------------------------------------+
```

Assignee is fixed to the current user here. Deadline filters include All, Overdue, Today, and Next 7 Days. Use the same date definitions as the dashboard. An empty assignment list links to Projects.

## 8. Settings — `/settings`

```text
+----------------+------------------------------------------------------+
| Sidebar        | Settings                                             |
|                +------------------------------------------------------+
|                | Profile                                              |
|                | Display name [Your name____________________]         |
|                |                                       [Save profile] |
|                +------------------------------------------------------+
|                | Workspace preferences                                |
|                | Name [My workspace___]  Default view [List v]         |
|                |                                   [Save preferences] |
|                +------------------------------------------------------+
|                | Appearance                                           |
|                | Theme       (o) Light    ( ) Dark                    |
|                +------------------------------------------------------+
|                | Workspace data                                       |
|                | [Export JSON]   Import JSON [Choose file]             |
|                | Data is saved in this browser only.                  |
|                | Sample teammates are not signed-in collaborators.    |
|                |                                     [Reset demo data]|
+----------------+------------------------------------------------------+
```

Profile edits save explicitly. Theme selection applies immediately and persists. Reset opens a destructive confirmation explaining that current projects, tasks, activity, and settings will be replaced by the demo workspace.

## 9. Shared forms and confirmations

```text
+--------------------------------------------+
| New task                               [X] |
| Project: Placement preparation             |
| Title *                                    |
| [________________________________________] |
| Description                                |
| [________________________________________] |
| [________________________________________] |
| Status [To Do v]   Priority [Medium v]      |
| Assignee [Unassigned v]                    |
| Due date [Optional date__________________] |
|                                            |
|                     [Cancel] [Create task] |
+--------------------------------------------+

+--------------------------------------------+
| New project                            [X] |
| Name * [________________________________] |
| Description [___________________________] |
| Color [Indigo v]                          |
| Target date [Optional date______________] |
|                  [Cancel] [Create project] |
+--------------------------------------------+

+--------------------------------------------+
| Delete project?                            |
| This removes the project, its 8 tasks,      |
| and its activity from this browser.        |
| This action cannot be undone.              |
|                  [Cancel] [Delete project] |
+--------------------------------------------+
```

Show field errors below their inputs, preserve draft values after errors, and focus the first invalid field on submission. Cancellation discards the draft. Confirmations identify the actual entity and use the correct dependent-task count. Destructive dialogs initially focus Cancel.

## 10. Mobile layout

```text
+--------------------------------+
| [Menu] TaskFlow                 |
+--------------------------------+
| My Tasks                       |
| Assigned to you                |
| Search [____________________]  |
| [Filters (2)] [Sort v]         |
+--------------------------------+
| Update resume                  |
| Placement preparation          |
| High priority | Due today      |
| Status [To Do               v] |
+--------------------------------+
| Solve arrays                   |
| Interview practice             |
| Medium priority | Due 22 Dec   |
| Status [In Progress         v] |
+--------------------------------+
```

Menu opens a labeled navigation Sheet. Filter controls open a compact panel and keep active-filter count visible. Project/detail page columns stack vertically. Kanban scrolls within its own container, with column headings and status controls accessible. Forms fit the viewport with internal scrolling and reachable actions.

## 11. Shared application states

| State | Visible behavior | Available action |
| --- | --- | --- |
| No projects | Brief explanation and creation prompt | Create project |
| No project tasks | Empty workspace | Add task |
| No search matches | State that current filters found nothing | Clear filters |
| Missing task/project | Explain that the item is unavailable | Return to Projects |
| Archived project | Read-only banner | Restore project |
| Storage unavailable | Persistent notice that changes are unsaved | Retry saving |
| Invalid saved data | Recovery screen; preserve saved payload | Confirm reset or temporary session |
| Form invalid | Field-level explanation with existing input retained | Correct and resubmit |
| Successful edit | Updated UI and brief accessible feedback | Continue working |

Wireframes are the starting point for approval. Final styling should preserve these content priorities and interactions.
