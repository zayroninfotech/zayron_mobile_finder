'use client'

import React, { useEffect } from 'react'
import Link from 'next/link'
import { usePathname, useRouter } from 'next/navigation'
import {
  ArrowLeft,
  Compass,
  FileText,
  Home,
  LayoutGrid,
  LocateFixed,
  Moon,
  Radio,
  ShieldAlert,
  Sun,
} from 'lucide-react'
import { BrandLogo } from '@/shared/components/BrandLogo'
import { useTheme } from '@/shared/components/ThemeProvider'

export interface BrandNotFoundViewProps {
  variant?: 'user' | 'superadmin'
  embedded?: boolean
}

export function BrandNotFoundView({
  variant = 'user',
  embedded = false,
}: BrandNotFoundViewProps) {
  const pathname = usePathname()
  const router = useRouter()
  const isSuperAdmin = variant === 'superadmin'
  const { isDark, toggleTheme } = useTheme()

  useEffect(() => {
    if (embedded) return
    if (isSuperAdmin) {
      document.documentElement.setAttribute('data-portal', 'superadmin')
      return () => {
        document.documentElement.removeAttribute('data-portal')
      }
    }
  }, [embedded, isSuperAdmin])

  const requestedPath = pathname || '/'

  const content = (
    <div className="relative z-10 mx-auto w-full max-w-2xl px-[clamp(1rem,3cqi,2rem)] py-[clamp(2rem,5dvh,4rem)]">
      <div
        className={[
          'relative overflow-hidden rounded-2xl border p-[clamp(1.5rem,4cqi,3rem)] shadow-xl backdrop-blur-sm transition-colors',
          isSuperAdmin
            ? 'border-amber-200/80 bg-white/95 shadow-amber-500/5 dark:border-amber-500/20 dark:bg-[#0D131F]/95 dark:shadow-black/40'
            : 'border-slate-200/90 bg-white/95 shadow-indigo-500/5 dark:border-slate-800 dark:bg-[#0F1623]/95 dark:shadow-black/40',
        ].join(' ')}
      >
        {/* Top subtle accent line */}
        <div
          aria-hidden="true"
          className={[
            'absolute inset-x-0 top-0 h-[0.1875rem]',
            isSuperAdmin
              ? 'bg-gradient-to-r from-amber-400 via-[#F59E0B] to-amber-600'
              : 'bg-gradient-to-r from-[#4E45DC] via-indigo-500 to-sky-500',
          ].join(' ')}
        />

        {/* Eyebrow Pill */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <span
            className={[
              'inline-flex items-center gap-2 rounded-full border px-3 py-1 font-mono text-xs font-bold uppercase tracking-wider',
              isSuperAdmin
                ? 'border-amber-300/70 bg-amber-50 text-amber-800 dark:border-amber-500/30 dark:bg-amber-500/10 dark:text-[#F59E0B]'
                : 'border-indigo-200 bg-indigo-50 text-[#4E45DC] dark:border-indigo-500/30 dark:bg-indigo-500/10 dark:text-indigo-300',
            ].join(' ')}
          >
            <span className="relative flex h-2 w-2">
              <span
                className={[
                  'absolute inline-flex h-full w-full animate-ping rounded-full opacity-75',
                  isSuperAdmin ? 'bg-[#F59E0B]' : 'bg-[#4E45DC] dark:bg-indigo-400',
                ].join(' ')}
              />
              <span
                className={[
                  'relative inline-flex h-2 w-2 rounded-full',
                  isSuperAdmin ? 'bg-[#F59E0B]' : 'bg-[#4E45DC] dark:bg-indigo-400',
                ].join(' ')}
              />
            </span>
            {isSuperAdmin ? 'SUPERADMIN CONSOLE · HTTP 404' : 'ZAYROFINDER · HTTP 404'}
          </span>

          <span
            className={[
              'inline-flex h-10 w-10 items-center justify-center rounded-xl border',
              isSuperAdmin
                ? 'border-amber-200 bg-amber-50 text-amber-700 dark:border-amber-500/25 dark:bg-amber-500/10 dark:text-[#F59E0B]'
                : 'border-indigo-200 bg-indigo-50 text-[#4E45DC] dark:border-indigo-500/25 dark:bg-indigo-500/10 dark:text-indigo-400',
            ].join(' ')}
          >
            {isSuperAdmin ? (
              <ShieldAlert className="h-5 w-5" />
            ) : (
              <Compass className="h-5 w-5" />
            )}
          </span>
        </div>

        {/* 404 Display Numeral & Heading */}
        <div className="mt-6 space-y-3">
          <div
            className={[
              'font-display text-[clamp(4rem,11vw,6.75rem)] font-black leading-none tracking-tight select-none',
              isSuperAdmin
                ? 'text-[#D97706] dark:text-[#F59E0B]'
                : 'text-[#4E45DC] dark:text-indigo-400',
            ].join(' ')}
          >
            404
          </div>

          <h1 className="font-display text-[clamp(1.5rem,3vw,2.125rem)] font-extrabold tracking-tight text-slate-900 dark:text-white">
            {isSuperAdmin
              ? 'Command Route Not Found'
              : 'Signal Lost — Page Not Found'}
          </h1>

          <p className="text-base sm:text-lg leading-relaxed text-slate-600 dark:text-slate-400">
            {isSuperAdmin
              ? 'The requested console view does not exist or has been relocated within your SuperAdmin workspace.'
              : 'The page or beacon coordinate you requested does not exist on ZayroFinder. Head back to your workspace or landing overview.'}
          </p>
        </div>

        {/* Unresolved Route Badge */}
        <div
          className={[
            'mt-6 flex items-center gap-2.5 rounded-xl border px-3.5 py-2.5 font-mono text-sm',
            isSuperAdmin
              ? 'border-amber-200/70 bg-amber-50/50 text-slate-700 dark:border-slate-800 dark:bg-[#070B12] dark:text-slate-300'
              : 'border-slate-200 bg-slate-50/80 text-slate-700 dark:border-slate-800 dark:bg-[#090D16] dark:text-slate-300',
          ].join(' ')}
        >
          <Radio
            className={[
              'h-4 w-4 shrink-0',
              isSuperAdmin ? 'text-[#F59E0B]' : 'text-[#4E45DC] dark:text-indigo-400',
            ].join(' ')}
          />
          <span className="truncate" title={requestedPath}>
            {requestedPath}
          </span>
        </div>

        {/* Primary & Secondary Actions */}
        <div className="mt-7 flex flex-wrap items-center gap-3">
          {isSuperAdmin ? (
            <>
              <Link
                href="/superadmin/dashboard"
                className="inline-flex items-center gap-2 rounded-xl bg-[#F59E0B] px-5 py-2.5 text-sm font-bold text-slate-950 shadow-md shadow-amber-500/20 transition-colors hover:bg-[#D97706] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#F59E0B]"
              >
                <LayoutGrid className="h-4 w-4" />
                <span>Global Dashboard</span>
              </Link>
              <Link
                href="/superadmin/find-device"
                className="inline-flex items-center gap-2 rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-sm font-semibold text-slate-800 transition-colors hover:border-amber-400 hover:bg-amber-50/60 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100 dark:hover:border-amber-500/50 dark:hover:bg-amber-500/10"
              >
                <LocateFixed className="h-4 w-4 text-[#F59E0B]" />
                <span>Locate Device</span>
              </Link>
              <Link
                href="/superadmin/audit-log"
                className="inline-flex items-center gap-2 rounded-xl border border-slate-200 px-4 py-2.5 text-sm font-semibold text-slate-600 transition-colors hover:bg-slate-100 dark:border-slate-800 dark:text-slate-300 dark:hover:bg-slate-800/60"
              >
                <FileText className="h-4 w-4" />
                <span>Audit Log</span>
              </Link>
            </>
          ) : (
            <>
              <Link
                href="/dashboard"
                className="inline-flex items-center gap-2 rounded-xl bg-[#4E45DC] px-5 py-2.5 text-sm font-semibold text-white shadow-md shadow-[#4E45DC]/25 transition-colors hover:bg-[#3F37B8] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#4E45DC]"
              >
                <LayoutGrid className="h-4 w-4" />
                <span>Go to Dashboard</span>
              </Link>
              <Link
                href="/"
                className="inline-flex items-center gap-2 rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-sm font-semibold text-slate-800 transition-colors hover:border-indigo-400 hover:bg-indigo-50/60 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100 dark:hover:border-indigo-500/50 dark:hover:bg-indigo-500/10"
              >
                <Home className="h-4 w-4 text-[#4E45DC] dark:text-indigo-400" />
                <span>Back to Home</span>
              </Link>
              <Link
                href="/find-device"
                className="inline-flex items-center gap-2 rounded-xl border border-slate-200 px-4 py-2.5 text-sm font-semibold text-slate-600 transition-colors hover:bg-slate-100 dark:border-slate-800 dark:text-slate-300 dark:hover:bg-slate-800/60"
              >
                <LocateFixed className="h-4 w-4" />
                <span>Device Finder</span>
              </Link>
            </>
          )}

          <button
            type="button"
            onClick={() => router.back()}
            className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl px-3.5 py-2.5 text-sm font-medium text-slate-500 transition-colors hover:bg-slate-100 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-slate-800/70 dark:hover:text-white"
          >
            <ArrowLeft className="h-4 w-4" />
            <span>Go Back</span>
          </button>
        </div>
      </div>
    </div>
  )

  if (embedded) {
    return (
      <div className="flex min-h-[70dvh] w-full items-center justify-center">
        {content}
      </div>
    )
  }

  return (
    <div
      className={[
        '@container relative flex min-h-[100dvh] flex-col overflow-x-clip transition-colors duration-300',
        isSuperAdmin
          ? 'bg-slate-50 text-slate-900 dark:bg-[#070B12] dark:text-slate-100'
          : 'bg-[#f8fafc] text-slate-900 dark:bg-[#090d16] dark:text-slate-100',
      ].join(' ')}
    >
      {/* Subtle Ambient Background */}
      <div
        aria-hidden="true"
        className={[
          'pointer-events-none absolute inset-0',
          isSuperAdmin
            ? 'opacity-70 dark:opacity-100 [background-size:2rem_2rem] [background-image:linear-gradient(to_right,rgba(245,158,11,0.06)_0.0625rem,transparent_0.0625rem),linear-gradient(to_bottom,rgba(245,158,11,0.06)_0.0625rem,transparent_0.0625rem)]'
            : 'opacity-60 dark:opacity-100 [background-size:2rem_2rem] [background-image:linear-gradient(to_right,rgba(78,69,220,0.05)_0.0625rem,transparent_0.0625rem),linear-gradient(to_bottom,rgba(78,69,220,0.05)_0.0625rem,transparent_0.0625rem)]',
        ].join(' ')}
      />
      <div
        aria-hidden="true"
        className={[
          'pointer-events-none absolute left-1/2 top-1/4 h-[22rem] w-[min(42rem,85%)] -translate-x-1/2 rounded-full blur-[6.5rem]',
          isSuperAdmin
            ? 'bg-[#F59E0B]/12 dark:bg-[#F59E0B]/10'
            : 'bg-[#4E45DC]/12 dark:bg-indigo-500/12',
        ].join(' ')}
      />

      {/* Minimal Top Brand Bar */}
      <header
        className={[
          'relative z-10 w-full border-b backdrop-blur-md',
          isSuperAdmin
            ? 'border-slate-200/80 bg-white/85 dark:border-slate-800/80 dark:bg-[#070B12]/90'
            : 'border-slate-200/80 bg-white/85 dark:border-slate-800/80 dark:bg-[#090d16]/90',
        ].join(' ')}
      >
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-[clamp(1rem,3cqi,2rem)]">
          <Link
            href={isSuperAdmin ? '/superadmin/dashboard' : '/'}
            className="flex items-center gap-2.5 group"
          >
            <BrandLogo
              size="md"
              variant={isSuperAdmin ? 'golden' : 'primary'}
              className="transition-transform duration-200 group-hover:scale-105"
            />
            <div className="flex flex-col leading-tight">
              <span className="font-display text-lg font-extrabold tracking-tight text-slate-900 dark:text-white">
                Zayro
                <span
                  className={
                    isSuperAdmin
                      ? 'text-[#D97706] dark:text-[#F59E0B]'
                      : 'text-[#4E45DC] dark:text-indigo-400'
                  }
                >
                  Finder
                </span>
              </span>
              <span
                className={[
                  'font-mono text-[0.65rem] font-bold uppercase tracking-wider',
                  isSuperAdmin
                    ? 'text-[#D97706] dark:text-[#F59E0B]'
                    : 'text-slate-500 dark:text-slate-400',
                ].join(' ')}
              >
                {isSuperAdmin ? 'SUPERADMIN CONSOLE' : 'SPATIAL RECOVERY'}
              </span>
            </div>
          </Link>

          <button
            type="button"
            onClick={toggleTheme}
            aria-label={isDark ? 'Switch to Light Mode' : 'Switch to Dark Mode'}
            title={isDark ? 'Switch to Light Mode' : 'Switch to Dark Mode'}
            className="flex h-9 w-9 cursor-pointer items-center justify-center rounded-xl border border-slate-200 bg-slate-100 text-slate-700 transition-colors hover:bg-slate-200 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800"
          >
            {isDark ? (
              <Sun className="h-4 w-4 text-[#F59E0B]" />
            ) : (
              <Moon
                className={[
                  'h-4 w-4',
                  isSuperAdmin ? 'text-amber-700' : 'text-[#4E45DC]',
                ].join(' ')}
              />
            )}
          </button>
        </div>
      </header>

      <main className="relative z-10 flex flex-1 items-center justify-center">
        {content}
      </main>
    </div>
  )
}
