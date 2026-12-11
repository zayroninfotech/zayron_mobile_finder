'use client'

import { Menu, Moon, Sun, X } from 'lucide-react'
import { AccountPopover } from '@/shared/components/AccountPopover'
import { InitialsAvatar } from '@/shared/components/InitialsAvatar'
import type { User } from '@/shared/types/auth.types'

interface UserTopNavbarProps {
  user?: User | null
  activeTrackerCount?: number
  mobileOpen?: boolean
  isDark?: boolean
  isSigningOut?: boolean
  onToggleMobileSidebar?: () => void
  onToggleTheme?: () => void
  onSignOut?: () => void
}

export function UserTopNavbar({
  user,
  activeTrackerCount = 0,
  mobileOpen = false,
  isDark = false,
  isSigningOut = false,
  onToggleMobileSidebar,
  onToggleTheme,
  onSignOut,
}: UserTopNavbarProps) {
  return (
    <header className="sticky top-0 z-30 flex h-14 items-center justify-between border-b border-slate-200 bg-white/95 px-4 backdrop-blur-sm dark:border-slate-800 dark:bg-[#0B111E]/95 lg:px-5">
      <div className="flex items-center gap-3">
        {onToggleMobileSidebar ? (
          <button
            type="button"
            aria-label={mobileOpen ? 'Close menu' : 'Open menu'}
            aria-controls="user-navigation-sidebar"
            aria-expanded={mobileOpen}
            onClick={onToggleMobileSidebar}
            className="flex h-10 w-10 cursor-pointer items-center justify-center rounded-full border border-slate-200 text-slate-600 transition-all duration-150 ease-in-out hover:bg-slate-100 active:scale-95 motion-reduce:transition-none md:hidden dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
          >
            {mobileOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </button>
        ) : null}
      </div>

      <div className="flex items-center gap-2.5 sm:gap-3">
        <div
          className={[
            'hidden items-center gap-2 rounded-full border px-3 py-1 text-sm font-medium sm:inline-flex',
            activeTrackerCount > 0
              ? 'border-emerald-200 bg-emerald-50 text-emerald-700 dark:border-emerald-500/30 dark:bg-emerald-950/50 dark:text-emerald-300'
              : 'border-slate-200 bg-slate-50 text-slate-600 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300',
          ].join(' ')}
        >
          <span
            className={[
              'h-2 w-2 rounded-full',
              activeTrackerCount > 0 ? 'bg-emerald-500' : 'bg-slate-400',
            ].join(' ')}
          />
          {activeTrackerCount > 0
            ? `${activeTrackerCount} Active Tracker${activeTrackerCount === 1 ? '' : 's'}`
            : 'No Active Trackers'}
        </div>

        {onToggleTheme ? (
          <button
            type="button"
            aria-label={isDark ? 'Switch to light mode' : 'Switch to dark mode'}
            title={isDark ? 'Switch to light mode' : 'Switch to dark mode'}
            onClick={onToggleTheme}
            className="flex h-8 w-8 items-center justify-center rounded-full border border-slate-200 bg-white text-slate-600 transition-colors hover:bg-slate-100 hover:text-slate-900 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300 dark:hover:bg-slate-800 dark:hover:text-white"
          >
            {isDark ? <Sun className="h-4 w-4 text-amber-400" /> : <Moon className="h-4 w-4" />}
          </button>
        ) : null}

        {user && onSignOut ? (
          <AccountPopover
            name={user.full_name || user.username}
            email={user.email}
            roleLabel={user.role}
            profileHref="/profile"
            triggerAvatar={
              <InitialsAvatar name={user.full_name || user.username} size="sm" />
            }
            profileAvatar={
              <InitialsAvatar
                name={user.full_name || user.username}
                size="lg"
                className="shrink-0"
              />
            }
            variant="user"
            isSigningOut={isSigningOut}
            onSignOut={onSignOut}
          />
        ) : null}
      </div>
    </header>
  )
}
