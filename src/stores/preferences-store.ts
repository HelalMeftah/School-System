import { create } from 'zustand'
import { persist } from 'zustand/middleware'

export type ThemeMode = 'light' | 'dark'
export type LayoutDirection = 'rtl' | 'ltr'

interface PreferencesState {
  theme: ThemeMode
  direction: LayoutDirection
  setTheme: (theme: ThemeMode) => void
  toggleTheme: () => void
  setDirection: (direction: LayoutDirection) => void
  toggleDirection: () => void
}

export const usePreferencesStore = create<PreferencesState>()(
  persist(
    (set) => ({
      theme: 'light',
      direction: 'rtl',
      setTheme: (theme) => set({ theme }),
      toggleTheme: () =>
        set((state) => ({ theme: state.theme === 'light' ? 'dark' : 'light' })),
      setDirection: (direction) => set({ direction }),
      toggleDirection: () =>
        set((state) => ({ direction: state.direction === 'rtl' ? 'ltr' : 'rtl' })),
    }),
    {
      name: 'school-system-preferences',
      partialize: (state) => ({ theme: state.theme, direction: state.direction }),
    },
  ),
)
