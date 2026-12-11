'use client'

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
  type ReactNode,
} from 'react'
import { broadcastTabEvent, useTabSync } from '@/shared/services/tab-sync-channel'
import {
  applyThemeClass,
  persistThemePreference,
  readStoredDarkPreference,
  THEME_STORAGE_KEY,
} from '@/shared/services/theme'

export interface ThemeContextValue {
  isDark: boolean
  setDarkMode: (next: boolean) => void
  toggleTheme: () => void
}

const ThemeContext = createContext<ThemeContextValue>({
  isDark: false,
  setDarkMode: () => {},
  toggleTheme: () => {},
})

export function ThemeProvider({ children }: { children: ReactNode }) {
  const [isDark, setIsDark] = useState(false)

  useEffect(() => {
    const storedDark = readStoredDarkPreference()
    setIsDark(storedDark)
    applyThemeClass(storedDark)
  }, [])

  useEffect(() => {
    const handleStorage = (event: StorageEvent) => {
      if (event.key !== THEME_STORAGE_KEY) return
      const nextDark = event.newValue === 'dark'
      setIsDark(nextDark)
      applyThemeClass(nextDark)
    }

    window.addEventListener('storage', handleStorage)
    return () => {
      window.removeEventListener('storage', handleStorage)
    }
  }, [])

  useTabSync((event, meta) => {
    if (event.type === 'theme.changed' && meta.isRemote) {
      setIsDark(event.isDark)
      applyThemeClass(event.isDark)
      persistThemePreference(event.isDark)
    }
  })

  const setDarkMode = useCallback((next: boolean) => {
    setIsDark(next)
    applyThemeClass(next)
    persistThemePreference(next)
    broadcastTabEvent({ type: 'theme.changed', scope: 'app', isDark: next })
  }, [])

  const toggleTheme = useCallback(() => {
    setIsDark((prev) => {
      const next = !prev
      applyThemeClass(next)
      persistThemePreference(next)
      broadcastTabEvent({ type: 'theme.changed', scope: 'app', isDark: next })
      return next
    })
  }, [])

  return (
    <ThemeContext.Provider value={{ isDark, setDarkMode, toggleTheme }}>
      {children}
    </ThemeContext.Provider>
  )
}

export function useTheme(): ThemeContextValue {
  return useContext(ThemeContext)
}
