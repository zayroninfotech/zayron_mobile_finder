'use client'

import Link from 'next/link'
import {
  LayoutGrid,
  LocateFixed,
  PlusCircle,
  Radio,
  Settings,
} from 'lucide-react'

export type UserNavIconKey =
  | 'dashboard'
  | 'finder'
  | 'register'
  | 'profile'
  | 'beacon'

interface UserSidebarNavItemProps {
  href: string
  label: string
  isActive: boolean
  icon: UserNavIconKey
  collapsed?: boolean
  featured?: boolean
  onNavigate?: () => void
  onTooltipShow?: (label: string, top: number) => void
  onTooltipHide?: (trigger: HTMLElement) => void
}

const ICONS = {
  dashboard: LayoutGrid,
  finder: LocateFixed,
  register: PlusCircle,
  profile: Settings,
  beacon: Radio,
} as const

export function UserSidebarNavItem({
  href,
  label,
  isActive,
  icon,
  collapsed = false,
  featured = false,
  onNavigate,
  onTooltipShow,
  onTooltipHide,
}: UserSidebarNavItemProps) {
  const Icon = ICONS[icon]

  return (
    <Link
      href={href}
      aria-current={isActive ? 'page' : undefined}
      onClick={onNavigate}
      onPointerEnter={(event) => {
        if (collapsed) {
          const bounds = event.currentTarget.getBoundingClientRect()
          onTooltipShow?.(label, bounds.top + bounds.height / 2)
        }
      }}
      onPointerLeave={(event) => onTooltipHide?.(event.currentTarget)}
      onFocus={(event) => {
        if (collapsed) {
          const bounds = event.currentTarget.getBoundingClientRect()
          onTooltipShow?.(label, bounds.top + bounds.height / 2)
        }
      }}
      onBlur={(event) => onTooltipHide?.(event.currentTarget)}
      className={[
        'group relative flex h-11 w-full items-center gap-2 rounded-full text-sm font-medium transition-colors duration-150 ease-in-out focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#4E45DC]',
        featured
          ? isActive
            ? 'border border-indigo-300 bg-indigo-50 text-[#4E45DC] dark:border-indigo-500/40 dark:bg-indigo-950/60 dark:text-indigo-300'
            : 'border border-indigo-200/80 bg-indigo-50/50 text-[#4E45DC] hover:bg-indigo-50 dark:border-indigo-500/30 dark:bg-indigo-950/30 dark:text-indigo-300 dark:hover:bg-indigo-950/50'
          : isActive
            ? 'bg-indigo-50/90 font-semibold text-[#4E45DC] dark:bg-indigo-950/50 dark:text-indigo-300'
            : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-slate-800/70 dark:hover:text-slate-100',
      ].join(' ')}
    >
      <span className="flex h-10 w-10 shrink-0 items-center justify-center">
        <Icon
          className={[
            'h-[1.0625rem] w-[1.0625rem] shrink-0 transition-colors duration-150 ease-in-out',
            featured || isActive
              ? 'text-[#4E45DC] dark:text-indigo-300'
              : 'text-slate-400 group-hover:text-slate-600 dark:text-slate-500 dark:group-hover:text-slate-300',
          ].join(' ')}
        />
      </span>
      <span
        className={[
          'min-w-0 overflow-hidden whitespace-nowrap transition-[max-width,opacity,transform] ease-[cubic-bezier(0.2,0,0,1)] motion-reduce:transition-none',
          collapsed
            ? 'max-w-0 -translate-x-1.5 opacity-0 duration-100'
            : 'max-w-[13rem] translate-x-0 opacity-100 duration-[250ms]',
        ].join(' ')}
      >
        {label}
      </span>
    </Link>
  )
}
