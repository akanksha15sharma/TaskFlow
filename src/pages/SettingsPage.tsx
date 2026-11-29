import { useState } from 'react'
import { PageHeader } from '@/components/layout/PageHeader'
import { FeedbackMessage, type Feedback } from '@/components/shared/FeedbackMessage'
import { useTaskFlowApi, useTaskFlowStore } from '@/store/useTaskFlowStore'
import { ProfileForm, PreferencesForm, SettingsSection } from '@/features/settings/SettingsForms'
import { WorkspaceData } from '@/features/settings/WorkspaceData'
import { SavedProfiles } from '@/features/settings/SavedProfiles'

export function SettingsPage() {
  const data = useTaskFlowStore((state) => state.data)
  const store = useTaskFlowApi()
  const [feedback, setFeedback] = useState<Feedback | null>(null)
  const user = data.users[data.settings.currentUserId]
  return <>
    <PageHeader title="Settings" description="Manage your profile, workspace preferences and local data." />
    <FeedbackMessage feedback={feedback} />
    <div className="max-w-3xl space-y-6">
      <ProfileForm key={JSON.stringify(user)} user={user} onFeedback={setFeedback} />
      <SavedProfiles onFeedback={setFeedback} />
      <PreferencesForm key={`${data.settings.workspaceName}:${data.settings.defaultTaskView}`} settings={data.settings} onFeedback={setFeedback} />
      <SettingsSection title="Appearance"><label htmlFor="settings-theme" className="field-label">Theme</label><select id="settings-theme" className="field-input" value={data.settings.theme} onChange={(e) => {
        const result = store.getState().setTheme(e.target.value as 'light' | 'dark')
        setFeedback(result.ok ? { message: 'Theme updated.' } : { message: result.error, error: true })
      }}><option value="light">Light</option><option value="dark">Dark</option></select><p className="mt-2 text-sm text-muted-foreground">Applies immediately and stays in sync with the navbar theme control.</p></SettingsSection>
      <WorkspaceData onFeedback={setFeedback} />
    </div>
  </>
}
