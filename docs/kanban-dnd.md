# Kanban drag and drop

Status: **installed and active**. The application uses genuine `@dnd-kit/core` 6.3.1. The dependency, generated lockfile, board adapter, shared drag handles, and test commands are integrated. Preparation templates and the one-time activation script have been removed; application source is now the canonical implementation.

The production build and automated suites pass. Genuine sensor tests cover synthetic mouse, touch-pointer, and keyboard events. The subsequent [live production verification](live-verification.md) passed native mouse, keyboard and emulated touch moves, cancellation and reload persistence in Chrome. Physical-device scrolling, screen readers and exhaustive focus/geometry cases remain separate checks.

## User interaction

- Move a task using its labeled Move handle. Links, status selects, Edit, and Delete remain separate controls.
- Drop into To Do, In Progress, or Done, including an empty column.
- Pointer dragging supports mouse, pen, and touch Pointer Events and activates after more than eight pixels of movement.
- Keyboard: focus a Move handle; press Space or Enter to pick up; use Left/Right to select a column; press Space or Enter to drop.
- Escape or Tab cancels. Column-boundary arrows do not wrap or scroll the page.
- Same-column and outside-board drops do not change status, progress, activity, or saved data.
- Archived-project boards are read-only and have no drag handles or enabled drop targets.
- Status selects remain an independent way to perform every status change.

This implementation moves tasks between status columns. Manual ordering within a column remains outside scope: existing due-date/creation-date sorting is retained.

## Component structure

```mermaid
flowchart TD
    Page[ProjectTasksPage] --> Board[TaskBoard / DndContext]
    Board --> Config[Shared sensor and collision configuration]
    Config --> Pointer[PointerSensor: mouse, pen, touch]
    Config --> Keyboard[KeyboardSensor: adjacent columns]
    Board --> Column[StatusColumn / useDroppable]
    Column --> Task[DraggableTask / useDraggable]
    Task --> Card[Shared TaskCard]
    Card --> Handle[Move button: activator ref and listeners]
    Card --> Controls[Existing task links, selects, Edit and Delete]
    Board --> Overlay[Noninteractive DragOverlay]
    Board --> Feedback[Announcements and result feedback]
```

`TaskCard` remains presentational. `DraggableTask` supplies a handle through an optional prop, so list view does not gain drag behavior. The handle is a native focusable button with dnd-kit attributes and listeners; the card's other controls are not activators.

Each status column is one registered drop target. Cards themselves are not targets. The whole column remains available when empty, and highlighting is driven by `useDroppable().isOver`.

DragOverlay displays a lightweight title preview without duplicating focusable controls. It is separate from the scrolling task list, so the preview is not clipped to the board's overflow container. Its drop animation is disabled.

## Event workflow

```mermaid
flowchart TD
    Input[Move handle receives input] --> Sensor[dnd-kit sensor activates]
    Sensor --> Start[onDragStart captures identity and starting status]
    Start --> Over[onDragOver highlights and announces target]
    Over --> End{Finish gesture}
    End -->|Escape, Tab, pointercancel| Cancel[Clear drag state; restore focus; no mutation]
    End -->|Drop| Validate[applyBoardDrop reads latest Zustand state]
    Validate --> Valid{Valid cross-column move?}
    Valid -->|No| Reject[Explain no-op or rejection; no write]
    Valid -->|Yes| Commit[Call changeTaskStatus exactly once]
    Commit --> Result[Show result; focus handle or column heading]
    Reject --> Result
```

1. **Start:** record task ID, project ID, and source status. This ref is a transient identity snapshot, not a second task store.
2. **Over:** update visual/announced targeting through dnd-kit. Hover never changes task status.
3. **End:** clear the preview, read `store.getState()`, and delegate to `applyBoardDrop`.
4. **Cancel:** clear transient state and restore focus without invoking any domain action.

Pointer release outside all columns uses `pointerWithin`, so a task cannot snap to a nearby status after an invalid drop. Keyboard movement uses rectangle intersection after aligning the preview to an adjacent measured column. Left/Right advances one column, including empty columns, rather than an arbitrary pixel step.

## Integration issues fixed

### Unequal column heights

The prepared keyboard collision algorithm used `closestCenter`. When the source column was tall and an adjacent column short, a pickup near the top could be closer to the neighboring column's center even before an arrow was pressed. A pickup followed by an immediate drop could therefore change status unintentionally.

Keyboard collision detection now uses `rectIntersection`. The preview intersects its actual source column on pickup; the custom coordinate getter centers it within a target column only when the user chooses one. A regression test reproduces the old misclassification using the genuine `closestCenter` function and verifies the corrected behavior through the real KeyboardSensor.

### Tab and boundary behavior

dnd-kit 6.3.1 treats Tab as a default keyboard end key. The application instructions promise explicit Space/Enter confirmation, so the configuration now treats Tab as cancellation. It cannot silently accept a pending status change.

Left/Right events are consumed even at the first/last column. This keeps boundary arrows from scrolling the page while leaving the drag active. Unsupported movement keys do not invent a column transition.

## Drop validation

`applyBoardDrop` checks the target's known column ID, current project/task existence, project ownership, archive state, source-status freshness, and whether the status actually changes.

If a task is deleted, its project archived, or its current status differs from the drag-start status, the stale drop is rejected. Cross-project metadata cannot move a task. Same-column and outside drops are ignored without emitting a store notification, writing storage, or adding history.

The helper calls the existing `changeTaskStatus` action rather than bypassing domain rules. The store performs its normal final validation as well.

## Complete data flow

```mermaid
flowchart LR
    Gesture[Pointer or keyboard events] --> Kit[dnd-kit sensor and collision result]
    Kit --> Guard[Latest-state drop validation]
    Guard --> Action[Zustand changeTaskStatus]
    Action --> Commit[One workspace update: status, project timestamp, activity]
    Commit --> Tasks[List, board, task details]
    Commit --> Selectors[Project completion selectors]
    Selectors --> Progress[Project cards and overview]
    Commit --> Storage[Existing validated persistence adapter]
    Storage --> Restore[Same status restored after reload]
    Storage -->|Write failure| Unsaved[Keep session move and report unsaved state]
```

There is one task status in the workspace. No optimistic status collection or rollback layer is needed because hover and cancellation never mutate domain data. One accepted drop produces one domain notification, one activity entry, and one save attempt.

Completing or reopening a task changes derived project progress automatically. The activity message names the new status. Invalid saved data remains protected by the existing recovery rules; failed writes preserve usable session state with the shared unsaved notice.

Filters and sorting remain unchanged by a drop. A moved task can disappear from a status-filtered board while project progress still reflects all tasks. After the render, focus goes to its visible handle or the target column heading when the filter hides it. Keyboard/status controls continue to coexist.

## Accessibility and touch

The active adapter supplies dnd-kit screen-reader instructions and announcements, labeled handles, final result feedback, and explicit focus restoration. Status selects remain usable regardless of drag input preference.

Only Move handles use `touch-action: none`; the rest of each card and the board remain available for ordinary touch scrolling. PointerSensor uses Pointer Events for touch input rather than a parallel TouchSensor, avoiding duplicate activation paths. A primary-pointer/left-button check and distance threshold reduce accidental activation.

Pointer movement is tested with both `pointerType: mouse` and `pointerType: touch`, including touch `pointercancel`. This verifies the actual sensor event path with synthetic events, not physical-device gesture behavior. Pen uses the same PointerSensor contract but was not separately tested.

## Files

| File | Responsibility |
| --- | --- |
| `src/features/tasks/KanbanBoard.tsx` | DndContext, draggable cards, droppable columns, overlay, events, feedback and focus |
| `src/features/tasks/kanbanSensors.ts` | Exported real sensor options, keyboard coordinate adapter, collision rules |
| `src/features/tasks/boardDnd.ts` | Latest-state drop policy and pure adjacent-column geometry |
| `src/features/tasks/TaskViews.tsx` | Presentational cards/list and optional handle slot |
| `src/pages/ProjectTasksPage.tsx` | Active board integration with project ID and existing filters |
| `scripts/test-kanban.mjs` | Fourteen domain/drop/geometry checks |
| `scripts/test-kanban-ui.mjs` | Three genuine adapter-render checks |
| `scripts/test-kanban-sensors.mjs` | Ten genuine sensor-event/collision/store checks |

`@dnd-kit/core` 6.3.1 is installed through npm, with its generated transitive dependency entries in `package-lock.json`. No sortable package is required for status-only moves.

## Verification

```bash
npm test
npm run build
```

Targeted checks:

```bash
npm run test:kanban
npm run test:kanban-ui
npm run test:kanban-sensors
```

The sensor suite instantiates the genuine PointerSensor and KeyboardSensor classes. Native EventTarget fixtures dispatch synthetic events; measured rectangles and a minimal window/document boundary are supplied as test doubles. Sensor output is passed through the production collision function and drop helper into a real Zustand store with injected storage. React DndContext is not mounted by these event tests.

Verification on 2026-11-28: all **97 automated tests** passed: 27 data, 15 project, 19 task, 14 drop-policy/geometry, 9 layout/navigation, 3 adapter-render, and 10 genuine sensor-event tests. TypeScript checking and the production build passed. Installed dnd-kit/transitive package resolution, the generated lockfile entry, Markdown links, and Mermaid fences were verified.

Coverage includes mouse/touch activation, below-threshold clicks, primary-pointer rejection, hover without mutation, cross-column completion, outside/same-column no-ops, pointercancel/Escape/Tab cancellation, keyboard empty-target traversal and boundaries, unequal-height collision regression, archiving during a drag, progress, activity, and persistence reloads. Existing drop-policy tests cover deletion, stale status, cross-project rejection, failed writes, and corrupt-save preservation.

Adapter rendering checks verify real handles, original task controls, archived read-only markup, and unchanged list view. Data/project/task/navigation suites remain enabled. Tests do not substitute for visual layout, mounted React event wiring, physical touch behavior, screen-reader output, browser auto-scrolling, or actual focus restoration.

### Remaining local browser checks

The original sandboxed browser attempt failed with `setsockopt: Operation not permitted`. Later verification ran isolated Chrome outside that restriction against the production URL; see the [current results](live-verification.md). The checklist below includes additional device/accessibility coverage beyond that run.

On a local machine with browser access:

1. Drag with mouse and a touch device between all columns and an empty column; verify highlights and local board scrolling.
2. Test pickup without movement, same-column release, outside release, Escape, and touch interruption.
3. Use Space/Enter, Left/Right, Space/Enter; test Escape, Tab cancellation, and both board boundaries.
4. Verify no-ops add no history; valid moves update project progress/history and survive reload.
5. Apply a status filter, move a task out of it, and verify heading-focus fallback and screen-reader feedback.
6. Confirm links, status selects, and Edit/Delete remain independent; verify read-only archived boards and light/dark contrast.

## Interview explanation

“dnd-kit handles input and measures targets. The board translates a completed gesture into the same Zustand status action used by the select. Hover and cancellation stay local. A guarded drop checks fresh state, and one accepted action updates task status, history, progress, and persistence. Keyboard targeting uses actual rectangle overlap so unequal column heights cannot cause accidental moves.”

### References

- [dnd-kit keyboard sensor](https://dndkit.com/legacy/api-documentation/sensors/keyboard/)
- [dnd-kit DragOverlay](https://dndkit.com/legacy/api-documentation/draggable/drag-overlay/)
- Installed source: `node_modules/@dnd-kit/core/dist/core.cjs.development.js`, inspected for sensor key bindings and event behavior.
