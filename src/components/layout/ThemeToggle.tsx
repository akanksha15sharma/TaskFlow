import { Button } from '@/components/ui/button'
import { Icon } from '@/components/ui/icon'
import { useTaskFlowStore } from '@/store/useTaskFlowStore'

export function ThemeToggle() {
  const theme = useTaskFlowStore((state) => state.data.settings.theme)
  const setTheme = useTaskFlowStore((state) => state.setTheme)
  const next = theme === 'light' ? 'dark' : 'light'

  return (
    <Button aria-label={`Switch to ${next} theme`} onClick={() => setTheme(next)}>
      <Icon name={theme === 'light' ? 'moon' : 'sun'} />
      <span className="hidden sm:inline">{theme === 'light' ? 'Dark' : 'Light'} theme</span>
    </Button>
  )
}
