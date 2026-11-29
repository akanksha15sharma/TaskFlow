# TaskFlow setup guide

This records the initial scaffold setup. The current layout, added React Router dependency, new folders, and tests are described in [layout and routing](layout-and-routing.md).

## Scope and location

Project root: `~/Documents/TaskFlow`.

The existing planning documents were moved into this project's `docs/` directory. This stage establishes tooling and a minimal renderable scaffold only. No project/task workflows, routes, authentication, or saved application data are implemented.

## Setup approach

1. Created the dedicated project directory and moved the three existing Markdown documents into `docs/`.
2. Created a minimal React and TypeScript Vite scaffold manually. The `create-vite` command could not reach the npm registry because DNS/network access is unavailable in this environment.
3. Installed exact compatible versions using locally cached npm archives and generated `package-lock.json`. For packages with missing cache metadata, package manifests were recovered from their existing cached archives. No alternate registry or third-party application source was used.
4. Enabled React and Tailwind's Vite plugins in `vite.config.ts`.
5. Configured the `@/` alias in Vite and TypeScript, pointing to `src/`.
6. Added `components.json`, semantic CSS theme tokens, a class-name utility, and locally owned Card primitives as a minimal manual shadcn/ui setup.
7. Added a typed Zustand store and read its project name on the setup page to verify integration. This is scaffold metadata, not a project management feature.
8. Built the production output and checked the render path without opening a network port.

No scaffolding CLI is required at runtime. `npm ci` uses the committed lockfile for subsequent installations on a machine with registry access. Initial offline installation used `--ignore-scripts`; the installed packages built successfully without dependency lifecycle scripts.

## Dependency purpose

### Application dependencies

| Package | Installed version | Purpose in this scaffold |
| --- | --- | --- |
| `react` | 19.3.1 | Defines and renders components |
| `react-dom` | 19.3.1 | Mounts React into the HTML root |
| `zustand` | 5.1.0 | Creates the typed shared store; the setup page selects its project name |
| `clsx` | 2.1.1 | Combines conditional class names in the local `cn` utility |

### Development dependencies

| Package | Installed version | Purpose |
| --- | --- | --- |
| `vite` | 8.3.8 | Development server, module transformation, production bundling, local build preview |
| `@vitejs/plugin-react` | 6.3.0 | React support and Fast Refresh in Vite |
| `typescript` | 5.9.3 | Strict type checking before production builds |
| `@types/react` | 19.3.0 | Type declarations for React |
| `@types/react-dom` | 19.3.0 | Type declarations for React DOM |
| `@types/node` | 22.20.5 | Types for Node APIs used by the Vite configuration |
| `tailwindcss` | 4.3.5 | Utility CSS and theme token compilation |
| `@tailwindcss/vite` | 4.3.5 | Integrates Tailwind compilation into Vite |

shadcn/ui is represented by source components in `src/components/ui/`, its `components.json` configuration, and theme tokens, rather than a runtime component-library package. The starter Card uses native React elements and needs no Radix dependency. The CLI, icon packages, animation packages, and additional primitives are intentionally not installed until needed.

The `cn` utility currently uses `clsx` only. It does not resolve conflicting Tailwind classes. The current Card usage has no conflicting utilities; add `tailwind-merge` when introducing components that need class overrides. New interactive shadcn/ui components may require their own dependencies and stylesheet additions; review these when adding them rather than assuming all components are already installed.

React Router, linting, and test tooling remain in the development plan for later work. They are not needed to run this single-screen scaffold.

## Configuration

- `vite.config.ts`: React plugin, Tailwind plugin, runtime import alias.
- `tsconfig.app.json`: strict app checks, modern browser APIs, React JSX, compile-time alias.
- `tsconfig.node.json`: type checks the Vite configuration separately.
- `tsconfig.json`: references app/tooling configurations and exposes the alias to component tooling.
- `components.json`: shadcn/ui style, TypeScript setting, CSS entry, and component aliases. Tailwind v4 uses CSS-first configuration, so the config path is empty.
- `src/styles/globals.css`: Tailwind import, semantic color/radius tokens, dark-class token overrides, and basic page styles. A theme switch is not implemented.
- `.gitignore`: excludes dependencies, generated output, local environment files, and compiler metadata.
- `package-lock.json`: records exact dependency resolution. Retain it with the source.

## Current folder structure

```text
TaskFlow/
  docs/
    README.md
    setup.md
    taskflow-development-plan.md
    taskflow-wireframes.md
  src/
    app/
      App.tsx                 # Minimal setup screen
    components/
      ui/
        card.tsx              # Local Card primitives
    lib/
      utils.ts                # Shared class-name helper
    store/
      useTaskFlowStore.ts     # Typed scaffold state
    styles/
      globals.css             # Tailwind and theme tokens
    main.tsx                  # React entry point
  .gitignore
  components.json
  index.html
  package.json
  package-lock.json
  tsconfig.json
  tsconfig.app.json
  tsconfig.node.json
  vite.config.ts
  README.md
```

Generated `node_modules/` and `dist/` are omitted from this tree and ignored by Git. Feature folders will be created when actual features are implemented; the full proposed structure remains in the development plan.

## Simple workflow diagram

```mermaid
flowchart TD
    Edit[Edit React and TypeScript source] --> Dev[npm run dev]
    Dev --> Vite[Vite transforms modules]
    Vite --> UI[React UI and local shadcn components]
    CSS[Tailwind theme and utilities] --> UI
    Store[Zustand shared state] --> UI
    UI --> Review[Review in local browser]
    Review --> Check[npm run typecheck]
    Check --> Build[npm run build]
    Build --> Output[dist static assets]
    Output --> Preview[npm run preview]
```

Explain it in interviews as: Vite serves source during development, React builds the interface, Tailwind styles it, local shadcn/ui primitives provide reusable building blocks, and Zustand supplies shared state. TypeScript checks the source before Vite generates the static production build.

## Daily workflow

1. Run `npm ci` after cloning or when reproducing the lockfile installation; no reinstall is needed for normal source edits.
2. Run `npm run dev` and open Vite's printed Local URL.
3. Edit source files; Vite updates the browser during development.
4. Run `npm run typecheck` for a type-only check, or `npm run build` for types plus production output.
5. Use `npm run preview` to inspect the production build locally.
6. Stop local servers with Ctrl+C before ending the session.

## Verification record

Setup verified on 2026-11-28 with Node.js 22.22.1 and npm 9.2.0.

| Check | Result |
| --- | --- |
| Offline dependency installation and lockfile | Passed |
| Installed top-level package resolution | Passed |
| TypeScript checking through production build | Passed |
| Vite production build | Passed; emits HTML, JavaScript, and CSS into `dist/` |
| Development module transformation | Passed using Vite's middleware API without binding a port |
| Tailwind utility generation | Passed; expected utility present in transformed CSS |
| React rendering, local Card, Zustand, and import alias | Passed using in-process React rendering |
| HTTP development server | Attempted; blocked by sandbox socket permissions (`listen EPERM`) |
| Browser rendering and interaction | Not verified; browser tooling unavailable and no server port could be opened |

The in-process check exercises compilation and rendering but cannot prove browser layout, hydration, or Fast Refresh. To finish the live check on an unrestricted local terminal, run `npm run dev` and confirm the TaskFlow setup card appears without browser console errors. No feature implementation is required for that check.

## Official references

- [Vite guide](https://vite.dev/guide/)
- [Tailwind with Vite](https://tailwindcss.com/docs/installation/using-vite)
- [shadcn/ui manual setup](https://ui.shadcn.com/docs/installation/manual)
- [Zustand documentation](https://zustand.docs.pmnd.rs/)

These explain the upstream tools. This scaffold deliberately installs only the subset needed for the setup screen.
