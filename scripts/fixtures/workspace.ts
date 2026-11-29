import type { Project, Task, Theme, Workspace } from '@/types/models'
import { addDays, localDate } from '@/lib/dates'

const index = <T extends { id: string }>(items: T[]): Record<string, T> => Object.fromEntries(items.map((item) => [item.id, item]))

// Historical records used only by regression tests; never imported by the application.
export function createFixtureWorkspace(now = new Date(), theme: Theme = 'light'): Workspace {
  const today = localDate(now)
  const createdAt = new Date(now.getTime() - 14 * 86400000).toISOString()
  const updatedAt = now.toISOString()
  const projects = index<Project>([
    { id: 'project-placement', name: 'Placement preparation', description: 'Polish application materials and prepare a portfolio walkthrough.', color: 'indigo', targetDate: addDays(today, 14), archivedAt: null, createdAt, updatedAt },
    { id: 'project-interviews', name: 'Interview practice', description: 'Practice coding, SQL, and clear technical explanations.', color: 'emerald', targetDate: addDays(today, 21), archivedAt: null, createdAt, updatedAt },
    { id: 'project-archive', name: 'Campus workshop', description: 'An archived practice workspace retained for reference.', color: 'amber', targetDate: addDays(today, -7), archivedAt: updatedAt, createdAt, updatedAt },
  ])
  const task = (id: string, projectId: string, title: string, status: Task['status'], priority: Task['priority'], assigneeId: string | null, offset: number | null): Task => ({ id, projectId, title, description: `Prepare and review: ${title.toLowerCase()}.`, status, priority, assigneeId, dueDate: offset === null ? null : addDays(today, offset), createdAt, updatedAt })
  const tasks = index([
    task('task-resume', 'project-placement', 'Review resume with a peer', 'todo', 'high', 'user-you', -2),
    task('task-portfolio', 'project-placement', 'Rehearse portfolio walkthrough', 'in_progress', 'high', 'user-you', 0),
    task('task-application', 'project-placement', 'Prepare application checklist', 'done', 'medium', 'user-you', -1),
    task('task-arrays', 'project-interviews', 'Practice array problems', 'todo', 'high', 'user-you', 1),
    task('task-mock', 'project-interviews', 'Host a mock interview', 'in_progress', 'medium', 'user-alex', 3),
    task('task-sql', 'project-interviews', 'Review SQL joins', 'done', 'low', 'user-sam', -3),
    task('task-notes', 'project-interviews', 'Organize revision notes', 'todo', 'low', null, null),
    task('task-old', 'project-archive', 'Collect workshop feedback', 'todo', 'low', 'user-you', -10),
    task('task-old-done', 'project-archive', 'Prepare workshop slides', 'done', 'low', 'user-sam', -12),
  ])
  return {
    users: index([
      { id: 'user-you', name: 'You', initials: 'Y', avatarColor: 'indigo' },
      { id: 'user-alex', name: 'Alex Morgan', initials: 'AM', avatarColor: 'blue' },
      { id: 'user-sam', name: 'Sam Taylor', initials: 'ST', avatarColor: 'rose' },
    ]),
    projects,
    tasks,
    activities: index(Object.values(projects).map((p, i) => ({ id: `activity-demo-${i}`, projectId: p.id, taskId: null, actorId: 'user-you', type: 'project_created' as const, message: `Created ${p.name}.`, createdAt }))),
    settings: { currentUserId: 'user-you', theme, workspaceName: 'My workspace', defaultTaskView: 'list', onboardingComplete: true },
  }
}
