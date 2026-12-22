import { useEffect, type PropsWithChildren } from 'react'
import { usePreferencesStore } from '../../stores/preferences-store'

export function PreferencesProvider({ children }: PropsWithChildren) {
  const theme = usePreferencesStore((state) => state.theme)
  const direction = usePreferencesStore((state) => state.direction)

  useEffect(() => {
    const root = document.documentElement
    root.dataset.theme = theme
    root.dir = direction
    root.lang = direction === 'rtl' ? 'ar' : 'en'
    root.style.colorScheme = theme
  }, [theme, direction])

  return children
}
