'use client'

import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
  type CSSProperties,
} from 'react'
import Link from 'next/link'
import { usePathname, useRouter } from 'next/navigation'
import { useResizableSidebar } from '@/shared/hooks/use-resizable-sidebar'
import { SidebarResizeHandle } from '@/shared/components/SidebarResizeHandle'
import {
  FileText,
  LayoutGrid,
  LocateFixed,
  Menu,
  Moon,
  PanelLeftClose,
  PanelLeftOpen,
  Radio,
  Shield,
  SlidersHorizontal,
  Sun,
  Users,
} from 'lucide-react'
import { useAuthModal } from '@/features/auth/hooks/use-auth-modal'
import { useTheme } from '@/shared/components/ThemeProvider'
import { API_ENDPOINTS } from '@/shared/constants/api-urls'
import { HttpClientError, httpClient } from '@/shared/services/http-client'
import { broadcastTabEvent, useTabSync } from '@/shared/services/tab-sync-channel'
import { AccountPopover } from '@/shared/components/AccountPopover'
import { LoginLocationConsentPrompt } from '@/shared/components/LoginLocationConsentPrompt'
import type { User } from '@/shared/types/auth.types'
import { saAuthApi } from '../services/sa-auth-api'
import { saTabCache } from '../services/sa-tab-cache'

interface SuperAdminPortalContextValue {
  account: User | null
  isDark: boolean
  refreshSession: () => Promise<void>
}

const SuperAdminPortalContext = createContext<SuperAdminPortalContextValue>({
  account: null,
  isDark: false,
  refreshSession: async () => { },
})

export function useSuperAdminPortal() {
  return useContext(SuperAdminPortalContext)
}

export interface SuperAdminPortalShellProps {
  children: React.ReactNode
  operatorName?: string
  operatorEmail?: string
  operatorInitials?: string
  clusterLabel?: string
  onSignOut?: () => void | Promise<void>
}

interface NavItemConfig {
  label: string
  href: string
  icon: typeof LayoutGrid
}

const NAV_ITEMS: NavItemConfig[] = [
  {
    label: 'Global Dashboard',
    href: '/superadmin/dashboard',
    icon: LayoutGrid,
  },
  {
    label: 'Locate Device',
    href: '/superadmin/find-device',
    icon: LocateFixed,
  },
  {
    label: 'User Management',
    href: '/superadmin/users',
    icon: Users,
  },
  {
    label: 'Audit Log',
    href: '/superadmin/audit-log',
    icon: FileText,
  },
  {
    label: 'Configuration',
    href: '/superadmin/configuration',
    icon: SlidersHorizontal,
  },
]

const UNSHELL_ROUTES = ['/superadmin/reset-password', '/superadmin/404-error']

function computeOperatorInitials(
  fullName?: string | null,
  username?: string | null,
): string {
  const source = (fullName || username || '').trim()
  if (!source) return 'SA'
  const parts = source.split(/\s+/).filter(Boolean)
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase()
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase()
}

export function SuperAdminPortalShell({
  children,
  operatorName,
  operatorEmail,
  operatorInitials,
  onSignOut,
}: SuperAdminPortalShellProps) {
  const pathname = usePathname()
  const router = useRouter()
  const { open } = useAuthModal()
  const { isDark, toggleTheme: handleToggleTheme } = useTheme()

  const [account, setAccount] = useState<User | null>(null)
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false)
  const [mobileOpen, setMobileOpen] = useState(false)
  const [isCheckingSession, setIsCheckingSession] = useState(true)
  const [isSigningOut, setIsSigningOut] = useState(false)
  const [sessionError, setSessionError] = useState<string | null>(null)
  const {
    widthRem: sidebarWidthRem,
    minWidthRem,
    maxWidthRem,
    isResizing,
    startResize,
    stepWidth,
    resetWidth,
  } = useResizableSidebar({
    storageKey: 'zf-sa-sidebar-width',
    defaultWidthRem: 16,
    minWidthRem: 12.5,
    maxWidthRem: 23.75,
  })

  const isAuthScreen = UNSHELL_ROUTES.some((route) =>
    pathname?.startsWith(route),
  )

  const verifySession = useCallback(
    async (background = false) => {
      if (!background) setIsCheckingSession(true)
      setSessionError(null)
      let isRedirecting = false
      try {
        const response = await httpClient.request<{
          success: boolean
          data?: { account?: User }
        }>(API_ENDPOINTS.saProfile, { cache: 'no-store' })
        if (response.data?.account) {
          setAccount(response.data.account)
        }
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
        setSessionError(
          cause instanceof Error
            ? cause.message
            : 'Unable to verify your session.',
        )
      } finally {
        if (!isRedirecting && !background) setIsCheckingSession(false)
      }
    },
    [open, router],
  )

  useEffect(() => {
    if (!isAuthScreen) void verifySession()
  }, [isAuthScreen, verifySession])

  useTabSync((event, meta) => {
    if (event.type === 'sa.profile_updated') {
      setAccount(event.account)
      return
    }
    if (event.type === 'auth.logout' && event.scope === 'superadmin' && meta.isRemote) {
      saTabCache.clear()
      router.replace('/')
    }
  })

  useEffect(() => {
    if (isAuthScreen) return
    const handleProfileUpdated = () => {
      void verifySession(true)
    }
    window.addEventListener('zayrofinder:profile-updated', handleProfileUpdated)
    return () => {
      window.removeEventListener(
        'zayrofinder:profile-updated',
        handleProfileUpdated,
      )
    }
  }, [isAuthScreen, verifySession])

  useEffect(() => {
    document.documentElement.setAttribute('data-portal', 'superadmin')
    return () => {
      document.documentElement.removeAttribute('data-portal')
    }
  }, [])

  const handleSignOut = async () => {
    if (isSigningOut) return
    setIsSigningOut(true)
    try {
      saTabCache.clear()
      broadcastTabEvent({ type: 'auth.logout', scope: 'superadmin' })
      if (onSignOut) {
        await onSignOut()
      } else {
        try {
          await saAuthApi.logout()
        } catch (err) {
          if (!(err instanceof HttpClientError && (err.status === 401 || err.status === 403))) {
            throw err
          }
        }
        router.replace('/')
      }
    } catch {
      router.replace('/')
    } finally {
      setIsSigningOut(false)
    }
  }

  const resolvedName =
    operatorName?.trim() || account?.full_name || account?.username || ''
  const resolvedEmail = operatorEmail?.trim() || account?.email || ''
  const resolvedInitials =
    operatorInitials?.trim() ||
    computeOperatorInitials(resolvedName, account?.username)

  if (isAuthScreen) {
    return <>{children}</>
  }

  if (isCheckingSession) {
    return (
      <div className="flex min-h-dvh items-center justify-center bg-slate-50 text-slate-900 dark:bg-[#070B12] dark:text-white">
        <div className="flex items-center gap-3 text-sm font-medium text-slate-500 dark:text-slate-400">
          <span className="h-4 w-4 animate-spin rounded-full border-2 border-sovereign-gold border-t-transparent" />
          <p role="status">Loading SuperAdmin Console…</p>
        </div>
      </div>
    )
  }

  if (sessionError) {
    return (
      <div className="flex min-h-dvh flex-col items-center justify-center gap-4 bg-slate-50 p-6 text-slate-900 dark:bg-[#070B12] dark:text-white">
        <p role="alert" className="text-base text-rose-400">
          {sessionError}
        </p>
        <button
          className="rounded-lg bg-sovereign-gold px-4 py-2 text-sm font-bold text-slate-950"
          onClick={() => void verifySession()}
          type="button"
        >
          Retry
        </button>
      </div>
    )
  }

  return (
    <SuperAdminPortalContext.Provider
      value={{
        account,
        isDark,
        refreshSession: () => verifySession(true),
      }}
    >
      <div
        className="superadmin-shell min-h-dvh bg-slate-50 text-slate-900 antialiased selection:bg-sovereign-gold selection:text-black dark:bg-[#070B12] dark:text-slate-100"
        style={
          {
            '--zf-sa-sidebar-width': `${sidebarCollapsed ? 4.75 : sidebarWidthRem}rem`,
          } as CSSProperties
        }
      >
        {mobileOpen ? (
          <div
            aria-hidden="true"
            className="fixed inset-0 z-40 bg-black/60 backdrop-blur-xs lg:hidden"
            onClick={() => setMobileOpen(false)}
          />
        ) : null}

        {/* Sidebar */}
        <aside
          id="app-sidebar"
          className={[
            'fixed inset-y-0 left-0 z-50 flex w-64 flex-col justify-between border-r border-slate-200 bg-white lg:w-(--zf-sa-sidebar-width) dark:border-slate-800/80 dark:bg-[#090E17]',
            isResizing ? 'transition-none' : 'transition-all duration-200',
            mobileOpen ? 'translate-x-0' : '-translate-x-full lg:translate-x-0',
          ].join(' ')}
        >
          <div>
            <div
              className={[
                'flex h-14 items-center border-b border-slate-100 dark:border-slate-800/70',
                sidebarCollapsed ? 'justify-center px-2' : 'gap-2.5 px-4',
              ].join(' ')}
            >
              <Link
                href="/superadmin/dashboard"
                className="flex items-center gap-2.5 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#F59E0B]"
              >
                <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-sovereign-gold text-slate-950 shadow-xs">
                  <Radio className="h-4 w-4" />
                </span>
                {!sidebarCollapsed ? (
                  <div className="leading-tight">
                    <span className="block text-base font-bold tracking-tight text-slate-900 dark:text-white">
                      ZayroFinder
                    </span>
                    <span className="flex items-center gap-1 font-mono text-xs font-bold uppercase tracking-wider text-amber-600 dark:text-sovereign-gold">
                      <span className="h-1.5 w-1.5 rounded-full bg-sovereign-gold" />
                      SUPERADMIN CONSOLE
                    </span>
                  </div>
                ) : null}
              </Link>
            </div>

            <nav aria-label="Sidebar" className="space-y-1 px-3 py-4">

              {NAV_ITEMS.map((item) => {
                const Icon = item.icon
                const isActive =
                  pathname === item.href ||
                  (item.href === '/superadmin/dashboard' &&
                    pathname === '/superadmin') ||
                  Boolean(pathname?.startsWith(`${item.href}/`))

                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    title={sidebarCollapsed ? item.label : undefined}
                    onClick={() => setMobileOpen(false)}
                    aria-current={isActive ? 'page' : undefined}
                    className={[
                      'group flex items-center gap-3 rounded-xl text-sm font-medium transition-colors',
                      sidebarCollapsed
                        ? 'justify-center px-2.5 py-2.5'
                        : 'px-3 py-2.5',
                      isActive
                        ? 'border-l-2 border-sovereign-gold bg-amber-500/15 font-semibold text-amber-900 dark:bg-amber-500/12 dark:text-sovereign-gold'
                        : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-slate-800/60 dark:hover:text-slate-100',
                    ].join(' ')}
                  >
                    <Icon
                      className={[
                        'h-4 w-4 shrink-0',
                        isActive
                          ? 'text-amber-700 dark:text-sovereign-gold'
                          : 'text-slate-400 group-hover:text-amber-600 dark:text-slate-500 dark:group-hover:text-sovereign-gold',
                      ].join(' ')}
                    />
                    {!sidebarCollapsed ? (
                      <>
                        <span className="truncate">{item.label}</span>
                        {isActive ? (
                          <span className="ml-auto h-1.5 w-1.5 rounded-full bg-sovereign-gold" />
                        ) : null}
                      </>
                    ) : null}
                  </Link>
                )
              })}
            </nav>
          </div>

          {!sidebarCollapsed ? (
            <SidebarResizeHandle
              widthRem={sidebarWidthRem}
              minWidthRem={minWidthRem}
              maxWidthRem={maxWidthRem}
              isResizing={isResizing}
              accent="gold"
              onPointerDown={startResize}
              onStepDelta={stepWidth}
              onDoubleClick={resetWidth}
            />
          ) : null}
        </aside>

        {/* Main Shell */}
        <div
          className={[
            'flex min-h-dvh flex-col lg:pl-(--zf-sa-sidebar-width)',
            isResizing ? 'transition-none' : 'transition-all duration-200',
          ].join(' ')}
        >
          <header className="sticky top-0 z-30 flex h-14 items-center justify-between border-b border-slate-200 bg-white/95 px-4 backdrop-blur-sm dark:border-slate-800/80 dark:bg-[#090E17]/95 lg:px-5">
            <div className="flex items-center gap-3">
              <button
                type="button"
                aria-label="Open navigation menu"
                onClick={() => setMobileOpen((o) => !o)}
                className="flex h-8 w-8 items-center justify-center rounded-lg border border-slate-200 text-slate-600 lg:hidden dark:border-slate-800 dark:text-slate-300"
              >
                <Menu className="h-4 w-4" />
              </button>

              <button
                id="sidebar-toggle-btn"
                type="button"
                aria-label={sidebarCollapsed ? 'Expand sidebar' : 'Collapse sidebar'}
                onClick={() => setSidebarCollapsed((c) => !c)}
                className="hidden h-8 w-8 cursor-pointer items-center justify-center rounded-lg border border-slate-200 text-slate-500 transition-colors hover:bg-slate-100 hover:text-slate-900 lg:flex dark:border-slate-800 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-sovereign-gold"
              >
                {sidebarCollapsed ? (
                  <PanelLeftOpen className="h-4 w-4" />
                ) : (
                  <PanelLeftClose className="h-4 w-4" />
                )}
              </button>

            </div>

            <div className="flex items-center gap-2.5">
              <button
                id="theme-toggle-btn"
                type="button"
                onClick={handleToggleTheme}
                aria-label={isDark ? 'Switch to light mode' : 'Switch to dark mode'}
                className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-sm font-semibold text-slate-700 transition-colors hover:bg-slate-100 dark:border-slate-800 dark:bg-[#0D131F] dark:text-slate-200 dark:hover:bg-slate-800"
              >
                {isDark ? (
                  <>
                    <Sun className="h-3.5 w-3.5 text-sovereign-gold" />
                    <span>Dark</span>
                  </>
                ) : (
                  <>
                    <Moon className="h-3.5 w-3.5 text-slate-600" />
                    <span>Light</span>
                  </>
                )}
              </button>

              <AccountPopover
                name={resolvedName || 'Superadmin'}
                email={resolvedEmail}
                roleLabel="SUPERADMIN"
                profileHref="/superadmin/profile-settings"
                triggerAvatar={
                  <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-sovereign-gold/70 bg-amber-500/20 font-mono text-sm font-bold text-amber-800 dark:text-sovereign-gold">
                    {resolvedInitials || 'SA'}
                  </span>
                }
                profileAvatar={
                  <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full border border-sovereign-gold/70 bg-amber-500/20 font-mono text-base font-bold text-amber-800 dark:text-sovereign-gold">
                    {resolvedInitials || 'SA'}
                  </span>
                }
                variant="superadmin"
                isSigningOut={isSigningOut}
                onSignOut={handleSignOut}
              />
            </div>
          </header>

          <main className="@container w-full min-w-0 flex-1 p-4 lg:p-5">{children}</main>
          <LoginLocationConsentPrompt role="SUPERADMIN" />
        </div>
      </div>
    </SuperAdminPortalContext.Provider>
  )
}
