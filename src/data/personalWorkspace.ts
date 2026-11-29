import type { Color, Theme, Workspace } from '@/types/models'

export interface WorkspaceSetup {
  name: string
  workspaceName: string
  avatarColor: Color
}

// A valid in-memory identity while setup is pending. It is neither shown as a
// configured profile nor persisted automatically on a first visit.
export function createPendingWorkspace(theme: Theme): Workspace {
  return {
    users: { 'user-local': { id: 'user-local', name: 'You', initials: 'Y', avatarColor: 'indigo' } },
    projects: {}, tasks: {}, activities: {},
    settings: { currentUserId: 'user-local', theme, workspaceName: 'My workspace', defaultTaskView: 'list', onboardingComplete: false },
  }
}
