import { useEffect, useState } from 'react'
import { localDate } from '@/lib/dates'

export function useToday() {
  const [today, setToday] = useState(() => localDate())
  useEffect(() => {
    let timer: ReturnType<typeof setTimeout>
    const refresh = () => {
      clearTimeout(timer)
      setToday(localDate())
      const next = new Date()
      next.setHours(24, 0, 0, 100)
      timer = setTimeout(refresh, next.getTime() - Date.now())
    }
    refresh()
    window.addEventListener('focus', refresh)
    return () => { clearTimeout(timer); window.removeEventListener('focus', refresh) }
  }, [])
  return today
}
