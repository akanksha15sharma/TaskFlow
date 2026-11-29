import { createStore } from 'zustand/vanilla'
import type { ActionResult, Activity, Project, ProjectInput, Settings, Task, TaskInput, TaskPatch, Theme, User, UserInput, Workspace } from '@/types/models'
import { createPendingWorkspace, type WorkspaceSetup } from '@/data/personalWorkspace'
import { applyTheme, readInitialTheme } from '@/lib/theme'
import { byId, initialsFor, parseWorkspace, validId } from '@/lib/validation'
import { describeTaskUpdate } from '@/lib/taskDisplay'
import { browserStorage, loadWorkspace, saveWorkspace, type PersistenceState, type StorageLike } from '@/services/storage'

export interface TaskFlowState {
  data: Workspace
  persistence: PersistenceState
  completeOnboarding: (input: WorkspaceSetup) => ActionResult
  createProject: (input: ProjectInput) => ActionResult<string>
  updateProject: (id: string, patch: Partial<ProjectInput>) => ActionResult
  archiveProject: (id: string) => ActionResult
  restoreProject: (id: string) => ActionResult
  deleteProject: (id: string) => ActionResult
  createTask: (input: TaskInput) => ActionResult<string>
  updateTask: (id: string, patch: TaskPatch) => ActionResult
  changeTaskStatus: (id: string, status: Task['status']) => ActionResult
  assignTask: (id: string, assigneeId: string | null) => ActionResult
  deleteTask: (id: string) => ActionResult
  createUser: (input: UserInput) => ActionResult<string>
  updateUser: (id: string, patch: Partial<UserInput>) => ActionResult
  deleteUser: (id: string) => ActionResult
  updateSettings: (patch: Partial<Settings>) => ActionResult
  setTheme: (theme: Theme) => ActionResult
  retrySave: () => boolean
  continueWithoutSaving: () => void
  reloadWorkspace: () => void
  replaceWorkspace: (workspace: unknown) => ActionResult
  clearWorkspace: () => void
}

interface StoreOptions {
  storage?: StorageLike | null
  now?: () => Date
  createId?: () => string
  initialTheme?: Theme
}

function patchFields<T extends object>(current: T, patch: Partial<T>, keys: (keyof T)[]): T {
  const next = { ...current }
  for (const key of keys) if (patch[key] !== undefined) next[key] = patch[key]!
  return next
}

function requireProject(data: Workspace, id: string, editable = true): Project {
  const project = byId(data.projects, id)
  if (!project) throw new Error('Project not found.')
  if (editable && project.archivedAt !== null) throw new Error('Restore the archived project before editing its work.')
  return project
}

function requireTask(data: Workspace, id: string): Task {
  const task = byId(data.tasks, id)
  if (!task) throw new Error('Task not found.')
  requireProject(data, task.projectId)
  return task
}

const without = <T>(records: Record<string, T>, predicate: (item: T) => boolean) => Object.fromEntries(Object.entries(records).filter(([, item]) => !predicate(item)))

export function createTaskFlowStore(options: StoreOptions = {}) {
  const now = options.now ?? (() => new Date())
  const generateId = options.createId ?? (() => crypto.randomUUID())
  const getStorage = options.storage === undefined ? browserStorage : () => options.storage ?? null
  const defaultTheme = options.initialTheme ?? readInitialTheme()
  const loaded = loadWorkspace(getStorage())
  const initialData = loaded.kind === 'loaded' ? loaded.data : createPendingWorkspace(defaultTheme)
  const initialPersistence: PersistenceState = loaded.kind === 'loaded'
    ? { status: 'saved', message: '' }
    : loaded.kind === 'empty'
      ? { status: 'saved', message: '' }
      : { status: loaded.kind, message: loaded.message }

  function nextId(data: Workspace): string {
    const id = validId(generateId())
    if ([data.users, data.projects, data.tasks, data.activities].some((records) => Object.hasOwn(records, id))) throw new Error('A generated ID already exists. Please retry.')
    return id
  }

  function log(data: Workspace, projectId: string, taskId: string | null, type: Activity['type'], message: string, at: string): Workspace {
    const id = nextId(data)
    const activity: Activity = { id, projectId, taskId, actorId: data.settings.currentUserId, type, message, createdAt: at }
    return { ...data, activities: { ...data.activities, [id]: activity } }
  }

  function touchProject(data: Workspace, projectId: string, at: string): Workspace {
    return { ...data, projects: { ...data.projects, [projectId]: { ...data.projects[projectId], updatedAt: at } } }
  }

  return createStore<TaskFlowState>()((set, get) => {
    function commit(candidate: Workspace) {
      const data = parseWorkspace(candidate)
      const previous = get().persistence
      const persistence = previous.status === 'saved' || previous.status === 'unsaved' ? saveWorkspace(getStorage(), data) : previous
      set({ data, persistence })
      applyTheme(data.settings.theme)
    }

    function run<T>(operation: (data: Workspace, at: string) => { data: Workspace; value: T }, allowPendingSetup = false): ActionResult<T> {
      try {
        if (!allowPendingSetup && !get().data.settings.onboardingComplete) throw new Error('Set up your profile and workspace first.')
        const result = operation(get().data, now().toISOString())
        commit(result.data)
        return { ok: true, value: result.value }
      } catch (error) {
        return { ok: false, error: error instanceof Error ? error.message : 'The change could not be applied.' }
      }
    }

    return {
      data: initialData,
      persistence: initialPersistence,
      completeOnboarding: (input) => run((data) => {
        if (data.settings.onboardingComplete) throw new Error('Your workspace is already set up. Update your profile in Settings.')
        const id = data.settings.currentUserId
        const user = { ...data.users[id], name: input.name, initials: initialsFor(input.name), avatarColor: input.avatarColor }
        return { data: { ...data, users: { ...data.users, [id]: user }, settings: { ...data.settings, workspaceName: input.workspaceName, onboardingComplete: true } }, value: undefined }
      }, true),
      createProject: (input) => run((data, at) => {
        const id = nextId(data)
        const project: Project = { id, name: input.name, description: input.description ?? '', color: input.color ?? 'indigo', targetDate: input.targetDate ?? null, archivedAt: null, createdAt: at, updatedAt: at }
        const next = { ...data, projects: { ...data.projects, [id]: project } }
        return { data: log(next, id, null, 'project_created', 'Created the project.', at), value: id }
      }),
      updateProject: (id, patch) => run((data, at) => {
        const project = requireProject(data, id)
        const updated = { ...patchFields<Project>(project, patch, ['name', 'description', 'color', 'targetDate']), updatedAt: at }
        return { data: log({ ...data, projects: { ...data.projects, [id]: updated } }, id, null, 'project_updated', 'Updated project details.', at), value: undefined }
      }),
      archiveProject: (id) => run((data, at) => {
        const project = requireProject(data, id)
        return { data: log({ ...data, projects: { ...data.projects, [id]: { ...project, archivedAt: at, updatedAt: at } } }, id, null, 'project_archived', 'Archived the project.', at), value: undefined }
      }),
      restoreProject: (id) => run((data, at) => {
        const project = requireProject(data, id, false)
        if (project.archivedAt === null) throw new Error('The project is already active.')
        return { data: log({ ...data, projects: { ...data.projects, [id]: { ...project, archivedAt: null, updatedAt: at } } }, id, null, 'project_restored', 'Restored the project.', at), value: undefined }
      }),
      deleteProject: (id) => run((data) => {
        requireProject(data, id, false)
        return { data: { ...data, projects: without(data.projects, (item) => item.id === id), tasks: without(data.tasks, (item) => item.projectId === id), activities: without(data.activities, (item) => item.projectId === id) }, value: undefined }
      }),
      createTask: (input) => run((data, at) => {
        requireProject(data, input.projectId)
        const id = nextId(data)
        const task: Task = { id, projectId: input.projectId, title: input.title, description: input.description ?? '', status: input.status ?? 'todo', priority: input.priority ?? 'medium', assigneeId: input.assigneeId ?? null, dueDate: input.dueDate ?? null, createdAt: at, updatedAt: at }
        const next = touchProject({ ...data, tasks: { ...data.tasks, [id]: task } }, input.projectId, at)
        return { data: log(next, input.projectId, id, 'task_created', `Created task: ${task.title.trim()}.`, at), value: id }
      }),
      updateTask: (id, patch) => run((data, at) => {
        const task = requireTask(data, id)
        const updated = { ...patchFields<Task>(task, patch, ['title', 'description', 'status', 'priority', 'assigneeId', 'dueDate']), updatedAt: at }
        const next = touchProject({ ...data, tasks: { ...data.tasks, [id]: updated } }, task.projectId, at)
        return { data: log(next, task.projectId, id, 'task_updated', describeTaskUpdate(task, updated, data.users), at), value: undefined }
      }),
      changeTaskStatus: (id, status) => get().updateTask(id, { status }),
      assignTask: (id, assigneeId) => get().updateTask(id, { assigneeId }),
      deleteTask: (id) => run((data, at) => {
        const task = requireTask(data, id)
        const next = touchProject({ ...data, tasks: without(data.tasks, (item) => item.id === id), activities: without(data.activities, (item) => item.taskId === id) }, task.projectId, at)
        return { data: log(next, task.projectId, null, 'task_deleted', `Deleted task: ${task.title}`, at), value: undefined }
      }),
      createUser: (input) => run((data) => {
        const id = nextId(data)
        const user: User = { id, name: input.name, initials: initialsFor(input.name), avatarColor: input.avatarColor ?? 'indigo' }
        return { data: { ...data, users: { ...data.users, [id]: user } }, value: id }
      }),
      updateUser: (id, patch) => run((data) => {
        const user = byId(data.users, id)
        if (!user) throw new Error('User not found.')
        const updated = patchFields<User>(user, patch, ['name', 'avatarColor'])
        updated.initials = initialsFor(updated.name)
        return { data: { ...data, users: { ...data.users, [id]: updated } }, value: undefined }
      }),
      deleteUser: (id) => run((data) => {
        if (!byId(data.users, id)) throw new Error('User not found.')
        if (data.settings.currentUserId === id) throw new Error('The current user cannot be deleted.')
        if (Object.values(data.tasks).some((item) => item.assigneeId === id) || Object.values(data.activities).some((item) => item.actorId === id)) throw new Error('Unassign this user first. Users referenced by activity history must be retained.')
        return { data: { ...data, users: without(data.users, (item) => item.id === id) }, value: undefined }
      }),
      updateSettings: (patch) => run((data) => ({ data: { ...data, settings: patchFields(data.settings, patch, ['currentUserId', 'theme', 'workspaceName', 'defaultTaskView']) }, value: undefined })),
      setTheme: (theme) => get().updateSettings({ theme }),
      retrySave: () => {
        if (!['saved', 'unsaved'].includes(get().persistence.status)) return false
        const persistence = saveWorkspace(getStorage(), get().data)
        set({ persistence })
        return persistence.status === 'saved'
      },
      continueWithoutSaving: () => set({ persistence: { status: 'temporary', message: 'Temporary session: changes are not being saved. Existing saved data is untouched.' } }),
      reloadWorkspace: () => {
        const result = loadWorkspace(getStorage())
        if (result.kind === 'invalid' || result.kind === 'unavailable') {
          set({ persistence: { status: result.kind, message: result.message } })
          return
        }
        const data = result.kind === 'loaded' ? result.data : createPendingWorkspace(defaultTheme)
        set({ data, persistence: { status: 'saved', message: '' } })
        applyTheme(data.settings.theme)
      },
      replaceWorkspace: (workspace) => {
        try {
          const data = parseWorkspace(workspace)
          set({ data, persistence: saveWorkspace(getStorage(), data) })
          applyTheme(data.settings.theme)
          return { ok: true, value: undefined }
        } catch (error) {
          return { ok: false, error: error instanceof Error ? error.message : 'Invalid workspace.' }
        }
      },
      clearWorkspace: () => {
        const current = get().data
        const id = current.settings.currentUserId
        const data = parseWorkspace({ ...current, users: { [id]: current.users[id] }, projects: {}, tasks: {}, activities: {} })
        set({ data, persistence: saveWorkspace(getStorage(), data) })
        applyTheme(data.settings.theme)
      },
    }
  })
}
