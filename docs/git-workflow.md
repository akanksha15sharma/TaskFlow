# Git workflow

The user has authorized automatic commit and push after each successfully completed logical step. The project-level [AGENTS.md](../AGENTS.md) records this preference for future work.

## Current state

TaskFlow is published to `git@github.com:akanksha15sharma/TaskFlow.git`; local `main` tracks `origin/main`. Production is [taskflow-iota-two-78.vercel.app](https://taskflow-iota-two-78.vercel.app). Use the existing Git identity and preserve history.

## Initial import history

The finished application was imported in present-day groups rather than inventing earlier development stages:

| Commit | Contents |
| --- | --- |
| `7a519ee` | Frontend and workspace state |
| `6780370` | Regression suites and production checks |
| `780c05e` | Planning and implementation guides |
| `ff470d6` | GitHub verification and Vercel configuration |

Merge `72a9716` preserves GitHub's initial README commit alongside all four local import commits. Documentation update `63e85f5` records the deployment preparation and local browser checks. The initial import groups represent a complete snapshot collectively; partial imports are not independently verified releases.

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

The [deployment guide](deployment.md) documents commit/push commands, production settings and the release workflow. Run the relevant checks before each commit, and `npm run verify` for the final application verification. Check remote history and the working tree after pushing. The [live verification report](live-verification.md) records production browser coverage separately from Git publication.


The [1 December completion review](final-architecture.md) passed 194 tests and production checks, but its normal stage/commit/push attempt failed at the read-only `.git/index.lock` boundary. SSH verification also failed at the system SSH configuration check. That review remains uncommitted/unpushed; existing history is unchanged.
