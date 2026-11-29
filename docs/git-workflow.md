# Git workflow

The user has authorized automatic commit and push after each successfully completed logical step. The project-level [AGENTS.md](../AGENTS.md) records this preference for future work.

## Current state

On 29 November 2026, this checkout has an initialized local Git repository on `main`. At the start of the import, it has no commits, configured remote or upstream. The existing Git author configuration is used without inventing an identity.

The initial import groups the existing application by concern as described below. GitHub publication requires the user's intended SSH repository URL. If that repository does not exist, the user must create it first; a new repository should default to private. Verify the actual local history and remote branch after publication rather than treating this guide as evidence that a push succeeded.

## Honest initial import

The existing application is already implemented. There are no earlier feature commits here to preserve or recover. Do not invent a development timeline, backdate commits or create temporary historical versions of completed features merely to populate a commit graph.

Once Git access is available, group the present-day import by actual concern, with messages that describe an import rather than earlier development events:

| Proposed commit | Contents |
| --- | --- |
| `feat: import TaskFlow frontend and workspace state` | Application source, favicon, entry HTML, package/lockfile and TypeScript/Vite/UI configuration |
| `test: add TaskFlow regression and production checks` | Test suites and production artifact checker |
| `docs: add TaskFlow planning and implementation guides` | README, docs and project collaboration workflow |
| `ci: configure GitHub verification and Vercel deployment` | GitHub workflow, Vercel routing, Node selection and repository hygiene configuration |

These are reviewable groups of the current snapshot, not a reconstruction of old feature stages. During the initial import, later groups supply files referenced by earlier groups, so only the complete import is a release candidate. Run `npm run verify` on the complete staged result and verify the final committed tree before pushing. If an actual existing local/remote history becomes available, inspect and retain it, then commit only real differences rather than importing again or overwriting the branch.

## Subsequent changes

```mermaid
flowchart LR
    Inspect[Inspect branch, history and user changes] --> Work[Complete one logical step]
    Work --> Verify[Run relevant tests and checks]
    Verify -->|Failure| Fix[Fix the failure]
    Fix --> Verify
    Verify -->|Pass| Stage[Stage only this step's files]
    Stage --> Commit[Create a meaningful current-date commit]
    Commit --> Push[Push to the established upstream]
    Push --> Confirm[Confirm remote branch has the commit]
    Push -->|Rejected or unavailable| Report[Keep local commit and report blocker]
```

Automatic commits/pushes apply to completed work in this project. Do not create empty commits to mark progress. Do not commit failing or unrelated work. A successful local commit and a successful remote push are separate results; report which one completed.

Use the existing branch/upstream. Before first publication, inspect any repository already named TaskFlow on the connected account. An existing nonempty repository must be inspected and its history preserved; do not force-push a fresh root commit over it. For a rejected non-fast-forward push, fetch and inspect the divergence, reconcile safely, rerun affected checks and push normally. Do not automatically rewrite history.

The [deployment guide](deployment.md) documents the standard local initialization/commit/push commands. Run `npm run verify` before committing the import to check the regression suites, TypeScript, production build and production artifacts. Record the actual verification and publication outcomes in the accompanying work report.
