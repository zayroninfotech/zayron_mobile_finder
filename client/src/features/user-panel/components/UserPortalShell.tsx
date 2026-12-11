'use client'

import { createContext, useCallback, useContext, useEffect, useState, type CSSProperties } from 'react'
import { useRouter } from 'next/navigation'
import { useAuthModal } from '@/features/auth/hooks/use-auth-modal'
import { useTheme } from '@/shared/components/ThemeProvider'
import { useResizableSidebar } from '@/shared/hooks/use-resizable-sidebar'
import { HttpClientError, httpClient } from '@/shared/services/http-client'
import { broadcastTabEvent, useTabSync } from '@/shared/services/tab-sync-channel'
import { useNotify } from '@/shared/components/ToastProvider'
import { LoginLocationConsentPrompt } from '@/shared/components/LoginLocationConsentPrompt'
import type { User } from '@/shared/types/auth.types'
import { UserSidebar } from './UserSidebar'
import { UserTopNavbar } from './UserTopNavbar'
import { userTabCache } from '../services/user-tab-cache'

interface UserPortalContextValue {
  user: User | null
  activeTrackerCount: number
  isDark: boolean
  setActiveTrackerCount: (count: number) => void
  refreshProfile: () => Promise<void>
}

const UserPortalContext = createContext<UserPortalContextValue>({
  user: null,
  activeTrackerCount: 0,
  isDark: false,
  setActiveTrackerCount: () => {},
  refreshProfile: async () => {},
})

export function useUserPortal() {
  return useContext(UserPortalContext)
}

interface UserPortalShellProps {
  children: React.ReactNode
}

export function UserPortalShell({ children }: UserPortalShellProps) {
  const router = useRouter()
  const { open } = useAuthModal()
  const { isDark, toggleTheme } = useTheme()
  const notify = useNotify()
  const [user, setUser] = useState<User | null>(null)
  const [isLoading, setIsLoading] = useState(true)
  const [isSigningOut, setIsSigningOut] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [sidebarCollapsed, setSidebarCollapsed] = useState(true)
  const [mobileOpen, setMobileOpen] = useState(false)
  const [isMobileViewport, setIsMobileViewport] = useState(false)
  const [activeTrackerCount, setActiveTrackerCount] = useState(0)
  const {
    widthRem: sidebarWidthRem,
    minWidthRem,
    maxWidthRem,
    isResizing,
    startResize,
    stepWidth,
    resetWidth,
  } = useResizableSidebar({
    storageKey: 'zf-user-sidebar-width',
    defaultWidthRem: 16,
    minWidthRem: 16,
    maxWidthRem: 17.5,
  })

  const handleLogout = async () => {
    if (isSigningOut) return
    setIsSigningOut(true)
    try {
      userTabCache.clear()
      broadcastTabEvent({ type: 'auth.logout', scope: 'user' })
      await httpClient.logout()
      router.replace('/')
    } catch (cause) {
      if (cause instanceof HttpClientError && (cause.status === 401 || cause.status === 403)) {
        router.replace('/')
        return
      }
      notify.error(
        'Sign out failed',
        cause instanceof Error ? cause.message : 'Please try again.',
      )
    } finally {
      setIsSigningOut(false)
    }
  }

  const verifySession = useCallback(async (background = false) => {
    if (!background) setIsLoading(true)
    setError(null)
    let isRedirecting = false
    try {
      const response = await httpClient.getProfile()
      setUser(response.data.profile ?? response.data.account)
    } catch (cause) {
      if (
        cause instanceof HttpClientError &&
        (cause.status === 401 || cause.status === 403)
      ) {
        isRedirecting = true
        open('login')
        router.replace('/')
        return
      }
      setError(cause instanceof Error ? cause.message : 'Unable to verify your session.')
    } finally {
      if (!isRedirecting && !background) setIsLoading(false)
    }
  }, [open, router])

  useEffect(() => {
    void verifySession()
  }, [verifySession])

  useTabSync((event, meta) => {
    if (event.type === 'user.profile_updated') {
      setUser(event.profile)
      return
    }
    if (event.type === 'auth.logout' && event.scope === 'user' && meta.isRemote) {
      userTabCache.clear()
      router.replace('/')
    }
  })

  useEffect(() => {
    const handleProfileUpdated = () => {
      void verifySession(true)
    }
    window.addEventListener('zayrofinder:profile-updated', handleProfileUpdated)
    return () => {
      window.removeEventListener('zayrofinder:profile-updated', handleProfileUpdated)
    }
  }, [verifySession])

  useEffect(() => {
    const desktopQuery = window.matchMedia('(min-width: 768px)')
    const syncViewport = () => {
      setIsMobileViewport(!desktopQuery.matches)
      if (desktopQuery.matches) setMobileOpen(false)
    }

    syncViewport()
    desktopQuery.addEventListener('change', syncViewport)
    return () => desktopQuery.removeEventListener('change', syncViewport)
  }, [])

  if (isLoading) {
    return (
      <div className="user-portal flex min-h-[100dvh] items-center justify-center bg-[#F8FAFC] dark:bg-[#090D16]">
        <div className="flex items-center gap-3 text-base font-medium text-slate-500 dark:text-slate-400">
          <span className="h-4 w-4 animate-spin rounded-full border-2 border-[#4E45DC] border-t-transparent" />
          <p role="status">Loading User Portal…</p>
        </div>
      </div>
    )
  }

  if (error) {
    return (
      <div className="user-portal flex min-h-[100dvh] flex-col items-center justify-center gap-4 bg-[#F8FAFC] p-6 dark:bg-[#090D16]">
        <p role="alert" className="text-base font-medium text-rose-600 dark:text-rose-400">
          {error}
        </p>
        <button
          className="rounded-lg bg-[#4E45DC] px-4 py-2 text-base font-semibold text-white transition-colors hover:bg-[#3F37B8]"
          onClick={() => void verifySession()}
          type="button"
        >
          Retry
        </button>
      </div>
    )
  }

  return (
    <UserPortalContext.Provider
      value={{
        user,
        activeTrackerCount,
        isDark,
        setActiveTrackerCount,
        refreshProfile: () => verifySession(true),
      }}
    >
      <div
        className="user-portal min-h-[100dvh] bg-[#F8FAFC] text-slate-900 dark:bg-[#090D16] dark:text-slate-100"
        style={
          {
            '--zf-user-sidebar-width': `${sidebarWidthRem}rem`,
            '--zf-user-sidebar-rail-width': '4.25rem',
          } as CSSProperties
        }
      >
        <UserSidebar
          collapsed={sidebarCollapsed}
          widthRem={sidebarWidthRem}
          minWidthRem={minWidthRem}
          maxWidthRem={maxWidthRem}
          isResizing={isResizing}
          onStartResize={startResize}
          onStepResize={stepWidth}
          onResetWidth={resetWidth}
          mobileOpen={mobileOpen}
          isMobileViewport={isMobileViewport}
          onCloseMobile={() => setMobileOpen(false)}
          onTogglePinned={() => setSidebarCollapsed((collapsed) => !collapsed)}
        />
        <div
          className={[
            'flex min-h-[100dvh] flex-col transition-[padding] duration-300 ease-[cubic-bezier(0.2,0,0,1)] motion-reduce:transition-none',
            sidebarCollapsed
              ? 'md:pl-[var(--zf-user-sidebar-rail-width)]'
              : 'md:pl-[var(--zf-user-sidebar-width)]',
            isResizing ? 'md:transition-none' : '',
          ].join(' ')}
        >
          <UserTopNavbar
            user={user}
            activeTrackerCount={activeTrackerCount}
            mobileOpen={mobileOpen}
            isDark={isDark}
            isSigningOut={isSigningOut}
            onToggleMobileSidebar={() => setMobileOpen((o) => !o)}
            onToggleTheme={toggleTheme}
            onSignOut={handleLogout}
          />
          <main className="@container w-full min-w-0 flex-1 p-4 lg:p-5">{children}</main>
        </div>
        <LoginLocationConsentPrompt role="USER" />
      </div>
    </UserPortalContext.Provider>
  )
}
