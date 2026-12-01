import { useRef, useState, type ReactNode } from 'react'
import { DndContext, DragOverlay, KeyboardSensor, PointerSensor, useDraggable, useDroppable, useSensor, useSensors } from '@dnd-kit/core'
import type { Task, TaskStatus } from '@/types/models'
import { useTaskFlowApi } from '@/store/useTaskFlowStore'
import { statusLabels, taskStatuses } from '@/lib/taskDisplay'
import { Button } from '@/components/ui/button'
import { applyBoardDrop, columnId, columnStatus, type BoardDrag } from './boardDnd'
import { boardCollisionDetection, keyboardSensorOptions, pointerSensorOptions } from './kanbanSensors'
import { TaskCard, type ViewProps } from './TaskViews'

const handleId = (id: string) => `task-drag-${id}`
const headingId = (status: TaskStatus) => `task-column-${status}`

function DraggableTask({ task, props, projectId }: { task: Task; props: ViewProps; projectId: string }) {
  const { setNodeRef, setActivatorNodeRef, attributes, listeners, isDragging } = useDraggable({
    id: task.id,
    disabled: props.readOnly,
    data: { taskId: task.id, projectId, sourceStatus: task.status, title: task.title },
  })
  return <li ref={setNodeRef} style={{ opacity: isDragging ? 0.35 : 1 }}>
    <TaskCard {...props} task={task} dragHandle={!props.readOnly && <button
      ref={setActivatorNodeRef}
      {...attributes}
      {...listeners}
      id={handleId(task.id)}
      type="button"
      aria-label={`Move ${task.title}`}
      className="inline-flex min-h-11 min-w-11 shrink-0 cursor-grab touch-none items-center justify-center rounded-lg border bg-card text-lg active:cursor-grabbing"
    ><span aria-hidden="true">⠿</span></button>} />
  </li>
}

function StatusColumn({ status, count, disabled, children }: { status: TaskStatus; count: number; disabled: boolean; children: ReactNode }) {
  const { setNodeRef, isOver } = useDroppable({ id: columnId(status), disabled })
  return <section ref={setNodeRef} aria-label={`${statusLabels[status]} column`}
    className={`min-h-80 rounded-xl border p-3 ${isOver ? 'border-primary bg-accent ring-2 ring-primary' : 'bg-muted/40'}`}>
    <h3 id={headingId(status)} tabIndex={-1} className="mb-4 rounded-sm text-sm font-semibold">{statusLabels[status]} ({count})</h3>
    {children}
  </section>
}

export function TaskBoard({ projectId, onCreate, ...props }: ViewProps & { projectId: string; onCreate: (status: TaskStatus) => void }) {
  const store = useTaskFlowApi()
  const [activeTask, setActiveTask] = useState<Task | null>(null)
  const drag = useRef<BoardDrag | null>(null)
  const sensors = useSensors(
    useSensor(PointerSensor, pointerSensorOptions),
    useSensor(KeyboardSensor, keyboardSensorOptions),
  )

  function restoreFocus(taskId: string, status: TaskStatus) {
    requestAnimationFrame(() => {
      // A status filter can hide the moved task; the target heading is stable.
      const node = document.getElementById(handleId(taskId)) ?? document.getElementById(headingId(status))
      node?.focus({ preventScroll: true })
      node?.scrollIntoView({ block: 'nearest', inline: 'nearest', behavior: 'auto' })
    })
  }

  return <DndContext id={`task-board-${projectId}`} sensors={sensors} collisionDetection={boardCollisionDetection}
    accessibility={{
      restoreFocus: false,
      screenReaderInstructions: { draggable: 'To move a task, focus its Move button and press Space or Enter. Use Left and Right arrows to select a status column. Press Space or Enter to drop, or Escape or Tab to cancel. The status select is also available.' },
      announcements: {
        onDragStart: ({ active }) => `Picked up ${active.data.current?.title ?? 'task'}. Use Left and Right to choose a status.`,
        onDragOver: ({ over }) => { const status = columnStatus(over?.id); return status ? `Over ${statusLabels[status]}.` : 'Outside the status columns.' },
        onDragEnd: () => 'Drag ended. Check the move feedback for the result.',
        onDragCancel: () => 'Move cancelled. Task unchanged.',
      },
    }}
    onDragStart={({ active }) => {
      const task = props.tasks.find((item) => item.id === active.id)
      if (!task || props.readOnly) return
      drag.current = { taskId: task.id, projectId, sourceStatus: task.status }
      setActiveTask(task)
    }}
    onDragCancel={() => {
      const snapshot = drag.current
      drag.current = null; setActiveTask(null)
      if (snapshot) restoreFocus(snapshot.taskId, snapshot.sourceStatus)
    }}
    onDragEnd={({ over }) => {
      const snapshot = drag.current
      drag.current = null; setActiveTask(null)
      if (!snapshot) return
      const result = applyBoardDrop(store.getState(), projectId, snapshot, over?.id)
      props.onFeedback({ message: result.message, error: result.kind === 'rejected' })
      restoreFocus(snapshot.taskId, result.status ?? snapshot.sourceStatus)
    }}>
    <p className="mb-3 text-sm text-muted-foreground">{props.readOnly ? 'Archived project: tasks are read-only.' : 'Drag a Move handle to another column, or use its status select. Keyboard: Space or Enter, then Left/Right, then Space or Enter to drop; Escape or Tab cancels.'}</p>
    <div role="region" aria-label="Task board; scroll horizontally to view all columns" tabIndex={0} className="overflow-x-auto rounded-xl pb-3">
      <div className="grid grid-cols-[repeat(3,minmax(17rem,1fr))] gap-4">
        {taskStatuses.map((status) => {
          const tasks = props.tasks.filter((task) => task.status === status)
          return <StatusColumn key={status} status={status} count={tasks.length} disabled={props.readOnly}>
            <ul className="space-y-3">{tasks.map((task) => <DraggableTask key={task.id} task={task} props={props} projectId={projectId} />)}</ul>
            {!tasks.length && <p className="py-4 text-sm text-muted-foreground">No tasks in this column.</p>}
            {!props.readOnly && <Button className="mt-4 w-full" onClick={() => onCreate(status)} aria-label={`Add task in ${statusLabels[status]}`}>Add task</Button>}
          </StatusColumn>
        })}
      </div>
    </div>
    <DragOverlay dropAnimation={null}>{activeTask && <div aria-hidden="true" className="pointer-events-none max-w-xs rounded-xl border border-primary bg-card p-4 text-card-foreground shadow-xl"><p className="break-words font-medium">{activeTask.title}</p><p className="mt-2 text-sm text-muted-foreground">Choose a status column</p></div>}</DragOverlay>
  </DndContext>
}
