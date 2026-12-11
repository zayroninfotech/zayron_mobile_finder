'use client'

import type { ReactNode } from 'react'
import { useState } from 'react'
import Link from 'next/link'
import { ChevronDown, LogOut, Settings, X } from 'lucide-react'
import { Popover } from '@base-ui/react/popover'

interface AccountPopoverProps {
  name: string
  email: string
  roleLabel: string
  profileHref: string
  triggerAvatar: ReactNode
  profileAvatar: ReactNode
  variant: 'user' | 'superadmin'
  isSigningOut?: boolean
  onSignOut: () => void
}

export function AccountPopover({
  name,
  email,
  roleLabel,
  profileHref,
  triggerAvatar,
  profileAvatar,
  variant,
  isSigningOut = false,
  onSignOut,
}: AccountPopoverProps) {
  const isSuperAdmin = variant === 'superadmin'
  const [isOpen, setIsOpen] = useState(false)

  return (
    <Popover.Root open={isOpen} onOpenChange={setIsOpen}>
      <Popover.Trigger
        type="button"
        aria-label={`Open account menu for ${name}`}
        className={[
          'group flex max-w-[min(18rem,45vw)] cursor-pointer items-center gap-2 rounded-full border py-1 pl-1.5 pr-2.5 text-left transition-colors focus-visible:outline-none focus-visible:ring-2',
          isSuperAdmin
            ? 'border-amber-500/30 bg-white text-slate-800 hover:bg-slate-50 focus-visible:ring-[#F59E0B] dark:bg-[#0D131F] dark:text-slate-100 dark:hover:bg-slate-800'
            : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50 focus-visible:ring-[#4E45DC] dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100 dark:hover:bg-slate-800',
        ].join(' ')}
      >
        {triggerAvatar}
        <span className="hidden min-w-0 leading-none sm:block">
          <span className="block truncate text-sm font-semibold">{name}</span>
          {/* <span
            className={[
              'mt-0.5 block text-xs font-semibold uppercase tracking-wider',
              isSuperAdmin ? 'text-amber-500 dark:text-[#F59E0B]' : 'text-slate-400',
            ].join(' ')}
          >
            {roleLabel}
          </span> */}
        </span>
        <ChevronDown
          aria-hidden="true"
          className="h-4 w-4 shrink-0 text-slate-400 transition-transform group-data-[popup-open]:rotate-180"
        />
      </Popover.Trigger>

      <Popover.Portal>
        <Popover.Positioner
          side="bottom"
          align="end"
          sideOffset={8}
          collisionPadding={12}
          className="z-[70]"
        >
          <Popover.Popup
            initialFocus={(openType) => openType === 'keyboard'}
            className={[
              'w-[min(24rem,calc(100vw-1.5rem))] overflow-hidden rounded-2xl border shadow-2xl outline-none',
              isSuperAdmin
                ? 'border-amber-500/25 bg-white text-slate-900 dark:bg-[#11151D] dark:text-slate-100'
                : 'border-slate-200 bg-white text-slate-900 dark:border-slate-700 dark:bg-[#111722] dark:text-slate-100',
            ].join(' ')}
          >
            <Popover.Title className="sr-only">Account</Popover.Title>
            <div className="flex items-start gap-3 p-4">
              {profileAvatar}
              <div className="min-w-0 flex-1 pt-1">
                <p className="truncate text-base font-semibold">{name}</p>
                <p className="mt-1 truncate text-sm text-slate-500 dark:text-slate-400">
                  {email}
                </p>
                <span
                  className={[
                    'mt-2 inline-flex rounded-full px-2 py-0.5 text-xs font-semibold uppercase tracking-wide',
                    isSuperAdmin
                      ? 'bg-amber-500/15 text-amber-700 dark:text-[#F59E0B]'
                      : 'bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300',
                  ].join(' ')}
                >
                  {roleLabel}
                </span>
              </div>
              <Popover.Close
                type="button"
                aria-label="Close account menu"
                className="flex h-9 w-9 shrink-0 cursor-pointer items-center justify-center rounded-full text-slate-500 transition-colors hover:bg-slate-100 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-white"
              >
                <X className="h-5 w-5" />
              </Popover.Close>
            </div>

            {/* <div
              aria-hidden="true"
              data-account-menu-extension
              className={[
                'min-h-12 border-y',
                isSuperAdmin
                  ? 'border-slate-200 dark:border-slate-700/80'
                  : 'border-slate-200 dark:border-slate-700',
              ].join(' ')}
            /> */}

            <div className="space-y-1 p-2">
              <Link
                href={profileHref}
                onClick={() => setIsOpen(false)}
                className={[
                  'flex h-11 w-full items-center gap-3 rounded-xl px-3 text-sm font-medium transition-colors',
                  isSuperAdmin
                    ? 'text-slate-700 hover:bg-slate-100 hover:text-slate-900 dark:text-slate-200 dark:hover:bg-slate-800 dark:hover:text-white'
                    : 'text-slate-700 hover:bg-slate-100 dark:text-slate-200 dark:hover:bg-slate-800',
                ].join(' ')}
              >
                <Settings className="h-4 w-4" />
                <span>Profile settings</span>
              </Link>
              <Popover.Close
                type="button"
                disabled={isSigningOut}
                onClick={onSignOut}
                className="flex h-11 w-full cursor-pointer items-center gap-3 rounded-xl px-3 text-sm font-semibold text-rose-600 transition-colors hover:bg-rose-50 disabled:cursor-not-allowed disabled:opacity-50 dark:text-rose-300 dark:hover:bg-rose-950/40"
              >
                <LogOut className="h-4 w-4" />
                <span>{isSigningOut ? 'Signing out...' : 'Sign out'}</span>
              </Popover.Close>
            </div>
          </Popover.Popup>
        </Popover.Positioner>
      </Popover.Portal>
    </Popover.Root>
  )
}
