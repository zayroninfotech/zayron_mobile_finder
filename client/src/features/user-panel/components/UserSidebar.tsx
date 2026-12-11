'use client'

import { useEffect, useRef, useState } from 'react'
import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { PanelLeftClose, PanelLeftOpen, Radio } from 'lucide-react'
import { SidebarResizeHandle } from '@/shared/components/SidebarResizeHandle'
import { UserSidebarNavItem, type UserNavIconKey } from './UserSidebarNavItem'

interface NavDef {
  href: string
  matchPaths: string[]
  label: string
  icon: UserNavIconKey
}

const MAIN_NAV_ITEMS: NavDef[] = [
  {
    href: '/dashboard',
    matchPaths: ['/dashboard', '/account/dashboard', '/account'],
    label: 'Dashboard',
    icon: 'dashboard',
  },
  {
    href: '/find-device',
    matchPaths: ['/find-device', '/live-location', '/account/find-device', '/account/live-location'],
    label: 'Device Finder',
    icon: 'finder',
  },
  {
    href: '/register-device',
    matchPaths: ['/register-device', '/account/register-device'],
    label: 'Register Device',
    icon: 'register',
  },
]

interface UserSidebarProps {
  collapsed?: boolean
  widthRem?: number
  minWidthRem?: number
  maxWidthRem?: number
  isResizing?: boolean
  onStartResize?: (event: React.PointerEvent<HTMLDivElement>) => void
  onStepResize?: (deltaRem: number) => void
  onResetWidth?: () => void
  mobileOpen?: boolean
  isMobileViewport?: boolean
  onCloseMobile?: () => void
  onTogglePinned?: () => void
}

export function UserSidebar({
  collapsed = true,
  widthRem = 16,
  minWidthRem = 16,
  maxWidthRem = 17.5,
  isResizing = false,
  onStartResize,
  onStepResize,
  onResetWidth,
  mobileOpen = false,
  isMobileViewport = false,
  onCloseMobile,
  onTogglePinned,
}: UserSidebarProps) {
  const pathname = usePathname()
  const [isNavHovered, setIsNavHovered] = useState(false)
  const [activeTooltip, setActiveTooltip] = useState<{ label: string; top: number } | null>(null)
  const tooltipTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null)
  const isExpanded = !collapsed || mobileOpen
  const showNavTooltips = collapsed && !mobileOpen && !isMobileViewport

  const clearTooltipTimer = () => {
    if (tooltipTimerRef.current) {
      clearTimeout(tooltipTimerRef.current)
      tooltipTimerRef.current = null
    }
  }

  const showTooltip = (label: string, top: number) => {
    if (!showNavTooltips) return
    clearTooltipTimer()
    setActiveTooltip({ label, top })
  }

  const hideTooltip = (trigger?: HTMLElement) => {
    if (trigger && (trigger.matches(':hover') || trigger === document.activeElement)) return
    clearTooltipTimer()
    tooltipTimerRef.current = setTimeout(() => setActiveTooltip(null), 120)
  }

  const handleTogglePinned = () => {
    clearTooltipTimer()
    setActiveTooltip(null)
    onTogglePinned?.()
  }

  useEffect(() => {
    return clearTooltipTimer
  }, [])

  useEffect(() => {
    if (showNavTooltips) return
    clearTooltipTimer()
    setActiveTooltip(null)
  }, [showNavTooltips])

  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key !== 'Escape') return
      clearTooltipTimer()
      setActiveTooltip(null)
      if (mobileOpen) onCloseMobile?.()
    }

    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [mobileOpen, onCloseMobile])

  return (
    <>
      <button
        type="button"
        tabIndex={-1}
        aria-label="Close navigation"
        aria-hidden="true"
        className={[
          'fixed inset-0 z-40 bg-slate-900/40 backdrop-blur-xs transition-opacity duration-200 ease-in-out motion-reduce:transition-none md:hidden',
          mobileOpen ? 'cursor-pointer opacity-100' : 'pointer-events-none opacity-0',
        ].join(' ')}
        onClick={onCloseMobile}
      />

      <aside
        id="user-navigation-sidebar"
        aria-hidden={isMobileViewport && !mobileOpen}
        inert={isMobileViewport && !mobileOpen}
        className={[
          'fixed inset-y-0 left-0 z-50 flex w-64 flex-col border-r border-slate-200 bg-white shadow-xl transition-[width,transform,box-shadow] duration-300 ease-[cubic-bezier(0.2,0,0,1)] motion-reduce:transition-none dark:border-slate-800 dark:bg-[#0B111E]',
          collapsed && !mobileOpen
            ? 'md:w-[var(--zf-user-sidebar-rail-width)] md:shadow-none'
            : 'md:w-[var(--zf-user-sidebar-width)] md:shadow-xl',
          isResizing ? 'md:transition-none' : '',
          mobileOpen ? 'translate-x-0' : '-translate-x-full md:translate-x-0',
        ].join(' ')}
      >
        <div className="border-b border-slate-100 px-3 py-3 dark:border-slate-800/80">
          {isExpanded ? (
            <div className="flex h-10 items-center justify-between gap-2">
              <Link
                href="/dashboard"
                onClick={onCloseMobile}
                className="flex min-w-0 items-center gap-2 rounded-full focus:outline-none focus-visible:ring-2 focus-visible:ring-[#4E45DC]"
              >
                <span className="flex h-10 w-10 shrink-0 items-center justify-center">
                  <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#4E45DC] text-white shadow-xs">
                    <Radio className="h-4 w-4" />
                  </span>
                </span>
                <span className="min-w-0 overflow-hidden whitespace-nowrap">
                  <span className="block text-base font-bold tracking-tight text-slate-900 dark:text-white">
                    ZayroFinder
                  </span>
                  <span className="block text-xs font-medium text-slate-500 dark:text-slate-400">
                    User Portal
                  </span>
                </span>
              </Link>
              <button
                type="button"
                aria-label="Collapse sidebar"
                aria-controls="user-navigation-sidebar"
                aria-expanded="true"
                onClick={handleTogglePinned}
                className="hidden h-10 w-10 shrink-0 cursor-pointer items-center justify-center rounded-full text-slate-600 transition-all duration-150 ease-in-out hover:bg-slate-100 active:scale-95 motion-reduce:transition-none md:flex dark:text-slate-300 dark:hover:bg-slate-800"
              >
                <PanelLeftClose className="h-5 w-5" />
              </button>
            </div>
          ) : (
            <div className="group relative flex h-10 w-10 items-center justify-center">
              <Link
                href="/dashboard"
                aria-label="Dashboard"
                onClick={onCloseMobile}
                className="flex h-10 w-10 items-center justify-center rounded-full transition-opacity duration-100 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#4E45DC] group-hover:pointer-events-none group-hover:opacity-0"
              >
                <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#4E45DC] text-white shadow-xs">
                  <Radio className="h-4 w-4" />
                </span>
              </Link>
              <button
                type="button"
                aria-label="Open sidebar"
                aria-controls="user-navigation-sidebar"
                aria-expanded="false"
                onClick={handleTogglePinned}
                className="peer pointer-events-none absolute inset-0 flex h-10 w-10 cursor-pointer items-center justify-center rounded-full text-slate-600 opacity-0 transition-all duration-150 ease-in-out group-hover:pointer-events-auto group-hover:bg-slate-100 group-hover:opacity-100 active:scale-95 focus-visible:pointer-events-auto focus-visible:opacity-100 focus-visible:ring-2 focus-visible:ring-[#4E45DC] motion-reduce:transition-none dark:text-slate-300 dark:group-hover:bg-slate-800"
              >
                <PanelLeftOpen className="h-5 w-5" />
              </button>
              <span
                role="tooltip"
                aria-hidden="true"
                className="pointer-events-auto absolute left-[calc(100%+0.5rem)] top-1/2 z-[70] -translate-y-1/2 whitespace-nowrap rounded-full bg-slate-200 px-3 py-1.5 text-xs font-medium text-slate-900 opacity-0 shadow-md transition-opacity duration-100 group-hover:opacity-100 peer-focus-visible:opacity-100 dark:bg-slate-700 dark:text-white"
              >
                Open sidebar
              </span>
            </div>
          )}
        </div>

        <nav
          aria-label="Account navigation"
          onMouseEnter={() => setIsNavHovered(true)}
          onMouseLeave={() => setIsNavHovered(false)}
          style={{
            scrollbarWidth: isNavHovered ? 'thin' : 'none',
            scrollbarColor: isNavHovered
              ? 'rgb(148 163 184 / 0.6) transparent'
              : 'transparent transparent',
          }}
          className="flex flex-1 flex-col gap-1 overflow-y-auto py-4 pl-3.5 pr-3"
        >
          {MAIN_NAV_ITEMS.map((item) => (
            <UserSidebarNavItem
              key={item.href}
              href={item.href}
              label={item.label}
              icon={item.icon}
              collapsed={!isExpanded}
              isActive={item.matchPaths.includes(pathname)}
              onNavigate={onCloseMobile}
              onTooltipShow={showTooltip}
              onTooltipHide={hideTooltip}
            />
          ))}

          <div className="my-2 border-t border-slate-100 pt-2 dark:border-slate-800/80">
            <UserSidebarNavItem
              href="/track"
              label="Tracker Beacon"
              icon="beacon"
              collapsed={!isExpanded}
              featured
              isActive={pathname === '/track'}
              onNavigate={onCloseMobile}
              onTooltipShow={showTooltip}
              onTooltipHide={hideTooltip}
            />
          </div>
        </nav>

        {activeTooltip && showNavTooltips ? (
          <div
            role="tooltip"
            aria-hidden="true"
            className="pointer-events-auto absolute left-[calc(100%+0.5rem)] z-[70] -translate-y-1/2 whitespace-nowrap rounded-full bg-slate-200 px-3 py-1.5 text-xs font-medium text-slate-900 shadow-md dark:bg-slate-700 dark:text-white"
            style={{ top: activeTooltip.top }}
            onPointerEnter={clearTooltipTimer}
            onPointerLeave={(event) => hideTooltip(event.currentTarget)}
          >
            {activeTooltip.label}
          </div>
        ) : null}

        {!collapsed && onStartResize ? (
          <SidebarResizeHandle
            widthRem={widthRem}
            minWidthRem={minWidthRem}
            maxWidthRem={maxWidthRem}
            isResizing={isResizing}
            accent="indigo"
            onPointerDown={onStartResize}
            onStepDelta={onStepResize}
            onDoubleClick={onResetWidth}
          />
        ) : null}
      </aside>
    </>
  )
}
