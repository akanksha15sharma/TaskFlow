export type Theme = 'light' | 'dark'
export type Color = 'indigo' | 'blue' | 'emerald' | 'amber' | 'rose'
export type TaskStatus = 'todo' | 'in_progress' | 'done'
export type TaskPriority = 'low' | 'medium' | 'high'

export interface User {
  id: string
  name: string
  initials: string
  avatarColor: Color
}

export interface Project {
  id: string
  name: string
  description: string
  color: Color
  targetDate: string | null
  archivedAt: string | null
  createdAt: string
  updatedAt: string
}

export interface Task {
  id: string
  projectId: string
  title: string
  description: string
  status: TaskStatus
  priority: TaskPriority
  assigneeId: string | null
  dueDate: string | null
  createdAt: string
  updatedAt: string
}

export type ActivityType = 'project_created' | 'project_updated' | 'project_archived' | 'project_restored' | 'task_created' | 'task_updated' | 'task_deleted'

export interface Activity {
  id: string
  projectId: string
  taskId: string | null
  actorId: string
  type: ActivityType
  message: string
  createdAt: string
}

export interface Settings {
  currentUserId: string
  theme: Theme
  workspaceName: string
  defaultTaskView: 'list' | 'board'
  onboardingComplete: boolean
}

export interface Workspace {
  users: Record<string, User>
  projects: Record<string, Project>
  tasks: Record<string, Task>
  activities: Record<string, Activity>
  settings: Settings
}

export interface ProjectInput {
  name: string
  description?: string
  color?: Color
  targetDate?: string | null
}

export interface TaskInput {
  projectId: string
  title: string
  description?: string
  status?: TaskStatus
  priority?: TaskPriority
  assigneeId?: string | null
  dueDate?: string | null
}

export interface UserInput {
  name: string
  avatarColor?: Color
}

export type TaskPatch = Partial<Omit<TaskInput, 'projectId'>>
export type ActionResult<T = undefined> = { ok: true; value: T } | { ok: false; error: string }
