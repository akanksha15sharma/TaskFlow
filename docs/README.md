# TaskFlow documentation

**Production:** [Open TaskFlow](https://taskflow-iota-two-78.vercel.app) · [Live verification and screenshots](live-verification.md)

**Final review:** [Architecture, essential workflows, data flow, fixes and blockers](final-architecture.md).

**Current experience:** [Personal onboarding, compatibility and data flow](personal-workspace.md). New workspaces start empty; existing saved work is preserved.

Status: live dashboard with Recharts graphics and quick actions, responsive layout, persistence, Projects, tasks, and Kanban are implemented. My Tasks is implemented with current-user assignments, filters and shared task actions. Settings is implemented with profile/preferences, JSON backups and confirmed workspace clearing.

- [Complete development plan](taskflow-development-plan.md): requirements, architecture, eight Mermaid diagrams, data models, state management, routes, components, phases, and acceptance criteria.
- [UI wireframes](taskflow-wireframes.md): desktop and mobile layouts, forms, and interaction states.
- [Setup guide](setup.md): installed dependencies, configuration, actual folder structure, workflow, and verification limits.
- [Layout and routing](layout-and-routing.md): current component hierarchy, navigation workflow, Mermaid diagrams, theme behavior, tests, and browser checklist.
- [Data and state](data-and-state.md): models, relationships, test fixtures, Zustand actions/selectors, safe persistence, recovery, and tests.
- [Projects](projects.md): live project pages, forms, archive/restore, deletion, progress, component/data-flow diagrams, and workflow tests.
- [Tasks](tasks.md): task forms/actions, list/board, details, filters, activity/progress integration, lifecycle diagrams, and tests.
- [Kanban drag and drop](kanban-dnd.md): installed integration, collision/keyboard fixes, component/event/data-flow diagrams, genuine sensor tests, and remaining browser checks.
- [Dashboard](dashboard.md): active Recharts components, live panels/quick actions, calculations, diagrams, sizing/theme fixes, tests, and browser-verification limits.

- [My Tasks](my-tasks.md): assignment scoping, reusable components, URL filters, sorting, workflows, diagrams, and tests.

- [Workspace profile](workspace-profile.md): shared sidebar/drawer profile, live Zustand subscriptions, settings shortcut and update workflow.

- [Settings](settings.md): profile/preferences, theme, validated JSON export/import, confirmed clearing, diagrams, and tests.

- [Application quality review](quality-review.md): findings, shared fixes, performance techniques, Mermaid workflows, regression tests, and browser limits.

- [GitHub and Vercel deployment](deployment.md): production configuration, publishing commands, SPA routing, metadata, build workflow diagrams, CI and rollback.

- [Git workflow](git-workflow.md): initial import history, automatic commits/pushes and history preservation.

Configured stack: React, TypeScript, Vite, Tailwind CSS, shadcn/ui foundations, Zustand, and React Router.

Mermaid blocks render in compatible Markdown viewers, including GitHub. Wireframes are intentionally plain text so they remain readable without additional tools.
