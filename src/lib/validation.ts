import type { Activity, Color, Project, Settings, Task, User, Workspace } from '@/types/models'
import { isCalendarDate } from './dates'

const colors = ['indigo', 'blue', 'emerald', 'amber', 'rose'] as const
const activityTypes = ['project_created', 'project_updated', 'project_archived', 'project_restored', 'task_created', 'task_updated', 'task_deleted'] as const

function object(value: unknown): Record<string, unknown> {
  if (!value || typeof value !== 'object' || Array.isArray(value)) throw new Error('Expected an object.')
  return value as Record<string, unknown>
}

function text(value: unknown, field: string, max: number, required = true): string {
  if (typeof value !== 'string') throw new Error(`${field} must be text.`)
  const result = value.trim()
  if ((required && !result) || result.length > max) throw new Error(`${field} must contain ${required ? '1' : '0'}–${max} characters.`)
  return result
}

export function validId(value: unknown): string {
  if (typeof value !== 'string' || !/^[a-z0-9][a-z0-9_-]{0,79}$/.test(value) || ['constructor', 'prototype'].includes(value)) throw new Error('Invalid record ID.')
  return value
}

function choice<T extends string>(value: unknown, choices: readonly T[], field: string): T {
  if (typeof value !== 'string' || !choices.includes(value as T)) throw new Error(`Invalid ${field}.`)
  return value as T
}

function timestamp(value: unknown): string {
  if (typeof value !== 'string' || !Number.isFinite(Date.parse(value)) || new Date(value).toISOString() !== value) throw new Error('Invalid timestamp.')
  return value
}

function dateOrNull(value: unknown): string | null {
  if (value === null) return null
  if (!isCalendarDate(value)) throw new Error('Invalid calendar date.')
  return value
}

export function initialsFor(name: string): string {
  return name.trim().split(/\s+/).slice(0, 2).map((part) => Array.from(part)[0]).join('').toUpperCase()
}

function user(value: unknown): User {
  const v = object(value)
  const name = text(v.name, 'User name', 80)
  if (v.initials !== initialsFor(name)) throw new Error('User initials do not match their name.')
  return { id: validId(v.id), name, initials: v.initials, avatarColor: choice<Color>(v.avatarColor, colors, 'avatar color') }
}

function project(value: unknown): Project {
  const v = object(value)
  return { id: validId(v.id), name: text(v.name, 'Project name', 80), description: text(v.description, 'Description', 2000, false), color: choice(v.color, colors, 'project color'), targetDate: dateOrNull(v.targetDate), archivedAt: v.archivedAt === null ? null : timestamp(v.archivedAt), createdAt: timestamp(v.createdAt), updatedAt: timestamp(v.updatedAt) }
}

function task(value: unknown): Task {
  const v = object(value)
  return { id: validId(v.id), projectId: validId(v.projectId), title: text(v.title, 'Task title', 120), description: text(v.description, 'Description', 2000, false), status: choice(v.status, ['todo', 'in_progress', 'done'], 'status'), priority: choice(v.priority, ['low', 'medium', 'high'], 'priority'), assigneeId: v.assigneeId === null ? null : validId(v.assigneeId), dueDate: dateOrNull(v.dueDate), createdAt: timestamp(v.createdAt), updatedAt: timestamp(v.updatedAt) }
}

function activity(value: unknown): Activity {
  const v = object(value)
  return { id: validId(v.id), projectId: validId(v.projectId), taskId: v.taskId === null ? null : validId(v.taskId), actorId: validId(v.actorId), type: choice(v.type, activityTypes, 'activity type'), message: text(v.message, 'Activity message', 300), createdAt: timestamp(v.createdAt) }
}

function records<T extends { id: string }>(value: unknown, parse: (value: unknown) => T): Record<string, T> {
  return Object.fromEntries(Object.entries(object(value)).map(([key, entry]) => {
    const parsed = parse(entry)
    if (validId(key) !== parsed.id) throw new Error('Record key does not match its ID.')
    return [key, parsed]
  }))
}

export function byId<T>(records: Record<string, T>, id: string): T | undefined {
  return Object.hasOwn(records, id) ? records[id] : undefined
}

// Build whitelisted records rather than merging arbitrary saved objects into state.
export function parseWorkspace(value: unknown): Workspace {
  const v = object(value)
  const users = records(v.users, user)
  const projects = records(v.projects, project)
  const tasks = records(v.tasks, task)
  const activities = records(v.activities, activity)
  const settingsValue = object(v.settings)
  const settings: Settings = { currentUserId: validId(settingsValue.currentUserId), theme: choice(settingsValue.theme, ['light', 'dark'], 'theme'), workspaceName: settingsValue.workspaceName === undefined ? 'My workspace' : text(settingsValue.workspaceName, 'Workspace name', 80), defaultTaskView: settingsValue.defaultTaskView === undefined ? 'list' : choice(settingsValue.defaultTaskView, ['list', 'board'], 'default task view'), onboardingComplete: true }
  // A missing flag denotes an existing version-one workspace, not a new visit.
  if (settingsValue.onboardingComplete !== undefined && typeof settingsValue.onboardingComplete !== 'boolean') throw new Error('Invalid workspace setup state.')
  settings.onboardingComplete = settingsValue.onboardingComplete === undefined ? true : settingsValue.onboardingComplete
  if (!byId(users, settings.currentUserId)) throw new Error('The current user does not exist.')
  for (const item of Object.values(tasks)) {
    if (!byId(projects, item.projectId)) throw new Error('A task references a missing project.')
    if (item.assigneeId !== null && !byId(users, item.assigneeId)) throw new Error('A task references a missing assignee.')
  }
  for (const item of Object.values(activities)) {
    if (!byId(projects, item.projectId) || !byId(users, item.actorId)) throw new Error('An activity references a missing project or actor.')
    if (item.taskId !== null && byId(tasks, item.taskId)?.projectId !== item.projectId) throw new Error('An activity references a missing or unrelated task.')
  }
  return { users, projects, tasks, activities, settings }
}
