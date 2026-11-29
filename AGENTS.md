# TaskFlow collaboration workflow

The user has authorized automatic commits and pushes after each successfully completed logical development step.

- Inspect existing Git history, branch, upstream and working-tree changes before committing. Preserve existing history and unrelated user changes.
- Complete the step and run the relevant checks before committing. Use a descriptive commit message for the actual change.
- Stage only files belonging to the completed step; do not include credentials, local data exports, generated builds or dependencies.
- Commit and push to the established branch/upstream without asking for permission again for this authorized workflow. Do not infer authorization for unrelated repositories or services.
- Keep separate logical steps in separate commits. Never fabricate historical development stages, backdate commits, invent an author identity, rewrite existing history or force-push.
- For an initial import of an already finished application, describe commits as a present-day import grouped by concern. Do not claim those commits were created during earlier feature development or that partial import commits are independently verified releases.
- If the repository has no configured remote/upstream, resolve the intended repository before pushing. Default a newly requested repository to private unless the user specifies otherwise.
- If authentication, network access or writable Git metadata is unavailable, finish safe local preparation, report the blocker and identify uncommitted/unpushed work. Do not bypass workspace permissions or claim that publishing succeeded.
