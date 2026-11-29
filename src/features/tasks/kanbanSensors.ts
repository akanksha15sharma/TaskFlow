import { pointerWithin, rectIntersection, type CollisionDetection, type KeyboardCoordinateGetter, type KeyboardSensorOptions, type PointerSensorOptions } from '@dnd-kit/core'
import { adjacentColumnCoordinates, columnId, columnStatus } from './boardDnd'
import { taskStatuses } from '@/lib/taskDisplay'

export const boardKeyboardCoordinates: KeyboardCoordinateGetter = (event, { currentCoordinates, context }) => {
  if (!['ArrowLeft', 'ArrowRight'].includes(event.code)) return
  // Boundary arrows should not scroll the page while a keyboard drag is active.
  event.preventDefault()
  if (!context.collisionRect) return
  const from = columnStatus(context.over?.id) ?? taskStatuses.find((status) => status === context.active?.data.current?.sourceStatus)
  if (!from) return
  const rects = Object.fromEntries(taskStatuses.map((status) => [status, context.droppableRects.get(columnId(status))]))
  return adjacentColumnCoordinates(event.code, from, currentCoordinates, context.collisionRect, rects)
}

// Vertical column centers can be far apart when their task counts differ.
// Intersection keeps a keyboard pickup in its actual column until it is moved.
export const boardCollisionDetection: CollisionDetection = (args) => args.pointerCoordinates ? pointerWithin(args) : rectIntersection(args)
export const pointerSensorOptions: PointerSensorOptions = { activationConstraint: { distance: 8 } }
export const keyboardSensorOptions: KeyboardSensorOptions = {
  coordinateGetter: boardKeyboardCoordinates,
  scrollBehavior: 'auto',
  keyboardCodes: { start: ['Space', 'Enter'], cancel: ['Escape', 'Tab'], end: ['Space', 'Enter'] },
}
