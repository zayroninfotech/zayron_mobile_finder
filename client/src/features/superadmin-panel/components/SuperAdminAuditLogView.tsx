'use client'

import { useCallback, useEffect, useState } from 'react'
import { ChevronLeft, ChevronRight, Clock, Download, Search } from 'lucide-react'
import { PopoverSelect, type PopoverSelectOption } from '@/shared/components/PopoverSelect'
import { useNotify } from '@/shared/components/ToastProvider'
import { downloadCsvFile } from '@/shared/utils/csv'
import {
  saDashboardApi,
  type SuperAdminAuditRecord,
} from '../services/sa-dashboard-api'
import { isAbortError, isCacheFresh, saTabCache } from '../services/sa-tab-cache'
import { describeAuditRecord } from '../utils/sa-formatters'

export type SuperAdminAuditActionType =
  | 'USER_ROLE'
  | 'POLICY_REV'
  | 'LOCATION_LOCK'
  | 'AUTH_ROTATION'

export interface SuperAdminAuditEvent {
  id: string
  timestamp: string
  action: string
  actionType: SuperAdminAuditActionType
  targetUser: string
  username: string
  ipAddress: string
  reason: string
}

export interface SuperAdminAuditLogViewProps {
  initialLogs?: SuperAdminAuditEvent[]
  totalCount?: number
  onExportCsv?: () => void
  onFilterLogs?: () => void
}

const ACTION_OPTIONS = [
  { value: 'all', label: 'All Actions' },
  { value: 'user.location.updated', label: 'Location Fix' },
  { value: 'user.login.succeeded', label: 'User Sign In' },
  { value: 'superadmin.login.succeeded', label: 'Admin Sign In' },
  { value: 'user.device.enrolled', label: 'Device Enrolled' },
  { value: 'user.device.ring.requested', label: 'Acoustic Ring' },
  { value: 'superadmin.snapshot.refreshed', label: 'Snapshot Refreshed' },
  { value: 'superadmin.user.suspended', label: 'Account Suspended' },
  { value: 'superadmin.user.activated', label: 'Account Activated' },
  { value: 'user.location_history.cleared', label: 'History Cleared' },
] as const

const AUDIT_LOGS_PAGE_SIZE = 20

const AUDIT_STATUS_OPTIONS: readonly PopoverSelectOption<'all' | 'SUCCESS' | 'OFFLINE'>[] = [
  { value: 'all', label: 'All Statuses' },
  { value: 'SUCCESS', label: 'Success' },
  { value: 'OFFLINE', label: 'Offline' },
]

export function SuperAdminAuditLogView({
  totalCount,
  onExportCsv,
  onFilterLogs,
}: SuperAdminAuditLogViewProps) {
  const notify = useNotify()

  const [page, setPage] = useState(1)
  const [searchQuery, setSearchQuery] = useState('')
  const [actionFilter, setActionFilter] = useState('all')
  const [statusFilter, setStatusFilter] = useState<'all' | 'SUCCESS' | 'OFFLINE'>('all')
  const initialAuditCache = saTabCache.getAudit(`${page}|${actionFilter}|${statusFilter}|${searchQuery.trim()}`)
  const [events, setEvents] = useState<SuperAdminAuditRecord[]>(
    () => initialAuditCache?.events ?? [],
  )
  const [total, setTotal] = useState<number>(initialAuditCache?.total ?? totalCount ?? 0)
  const [totalPages, setTotalPages] = useState(initialAuditCache?.totalPages ?? 1)
  const [isLoading, setIsLoading] = useState(!initialAuditCache)
  const [isExporting, setIsExporting] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const loadEvents = useCallback(
    async (isCancelled?: () => boolean) => {
      const key = `${page}|${actionFilter}|${statusFilter}|${searchQuery.trim()}`
      const cached = saTabCache.getAudit(key)
      if (cached && isCacheFresh(cached.updatedAt)) {
        setEvents(cached.events)
        setTotal(cached.total)
        setTotalPages(cached.totalPages)
        setError(null)
        setIsLoading(false)
        return
      }
      try {
        if (!cached) setIsLoading(true)
        setError(null)
        const data = await saTabCache.fetchAudit(key, async () => {
          const res = await saDashboardApi.getAuditLogs({
            page,
            limit: AUDIT_LOGS_PAGE_SIZE,
            action: actionFilter,
            status: statusFilter,
            q: searchQuery.trim() || undefined,
          })
          return {
            events: res.events.slice(0, AUDIT_LOGS_PAGE_SIZE),
            total: res.total,
            totalPages: res.total_pages,
          }
        })
        if (isCancelled?.()) return
        setEvents(data.events)
        setTotal(data.total)
        setTotalPages(data.totalPages)
      } catch (err) {
        if (isCancelled?.() || isAbortError(err)) return
        if (cached) {
          setEvents(cached.events)
          setTotal(cached.total)
          setTotalPages(cached.totalPages)
          return
        }
        setError(err instanceof Error ? err.message : 'Unable to load audit log.')
      } finally {
        if (!isCancelled?.()) {
          setIsLoading(false)
        }
      }
    },
    [page, actionFilter, statusFilter, searchQuery],
  )

  useEffect(() => {
    let cancelled = false
    const key = `${page}|${actionFilter}|${statusFilter}|${searchQuery.trim()}`
    const cached = saTabCache.getAudit(key)
    if (cached) {
      setEvents(cached.events)
      setTotal(cached.total)
      setTotalPages(cached.totalPages)
      setIsLoading(false)
      if (isCacheFresh(cached.updatedAt)) {
        return () => {
          cancelled = true
        }
      }
    }
    const timer = setTimeout(() => {
      void loadEvents(() => cancelled)
    }, 150)
    return () => {
      cancelled = true
      clearTimeout(timer)
    }
  }, [loadEvents, page, actionFilter, statusFilter, searchQuery])

  const handleExportCsv = async () => {
    if (onExportCsv) {
      onExportCsv()
      return
    }
    if (isExporting) return
    setIsExporting(true)
    try {
      const exported = await saDashboardApi.exportAllAuditLogs({
        action: actionFilter,
        status: statusFilter,
        q: searchQuery.trim() || undefined,
      })
      const rowsToExport = exported.events
      downloadCsvFile(
        `zayrofinder-audit-log-${new Date().toISOString().slice(0, 10)}.csv`,
        ['ID', 'Timestamp', 'Action', 'Username Email', 'Username Role', 'Details', 'Coords', 'Status'],
        rowsToExport.map((event) => {
          const info = describeAuditRecord(event)
          return [
            event.id,
            event.timestamp,
            info.badge,
            event.username_email || 'system',
            event.username_role || 'SYSTEM',
            info.details,
            info.coords,
            info.status,
          ]
        }),
      )
      notify.success('Audit CSV exported', `Downloaded ${rowsToExport.length} ledger row(s).`)
    } catch (err) {
      notify.error(
        'Export failed',
        err instanceof Error ? err.message : 'Unable to export audit log.',
      )
    } finally {
      setIsExporting(false)
    }
  }

  return (
    <div className="w-full space-y-5">
      {/* Header Row */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="font-mono text-xs font-bold uppercase tracking-wider text-amber-600 dark:text-sovereign-gold">
            Immutable Event Ledger
          </p>
          <h1 className="mt-0.5 font-bold tracking-tight text-slate-900 dark:text-white text-[clamp(1.75rem,2.4cqi+1rem,2.25rem)]">
            Audit Log
          </h1>
          <p className="mt-1 text-base text-slate-500 dark:text-slate-400">
            Real-time stream of authentication, device enrollment, location fixes, remote commands, and governance actions.
          </p>
        </div>

        <button
          type="button"
          disabled={isExporting}
          onClick={() => void handleExportCsv()}
          className="inline-flex cursor-pointer items-center gap-2 self-start rounded-lg bg-sovereign-gold px-4 py-2 text-sm font-bold text-slate-950 shadow-xs transition-colors hover:bg-[#fbbf24] disabled:opacity-60"
        >
          <Download className="h-3.5 w-3.5" />
          {isExporting ? 'Exporting…' : 'Export CSV'}
        </button>
      </div>

      {error ? (
        <div className="flex items-center justify-between rounded-xl border border-rose-500/30 bg-rose-500/10 px-4 py-3 text-sm text-rose-400">
          <span>{error}</span>
          <button
            type="button"
            onClick={() => void loadEvents()}
            className="cursor-pointer rounded-md border border-rose-500/40 px-3 py-1 font-semibold"
          >
            Retry
          </button>
        </div>
      ) : null}

      <section className="overflow-hidden rounded-xl border border-slate-200 bg-white dark:border-slate-800/90 dark:bg-[#0D131F]">
        {/* Toolbar */}
        <div className="flex flex-col gap-3 border-b border-slate-100 p-4 dark:border-slate-800 sm:flex-row sm:items-center sm:justify-between">
          <div className="relative w-full sm:flex-1">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => {
                setSearchQuery(e.target.value)
                setPage(1)
              }}
              placeholder="Search username, email, device, or details..."
              aria-label="Search audit events"
              className="w-full rounded-lg border border-slate-200 bg-slate-50 py-2 pl-9 pr-3 text-sm text-slate-900 placeholder:text-slate-400 focus:border-sovereign-gold focus:outline-none dark:border-slate-800 dark:bg-[#070B12] dark:text-white"
            />
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <PopoverSelect
              ariaLabel="Filter by action"
              value={actionFilter}
              options={ACTION_OPTIONS}
              variant="superadmin"
              onChange={(value) => {
                setActionFilter(value)
                setPage(1)
                onFilterLogs?.()
              }}
            />

            <PopoverSelect
              ariaLabel="Filter by status"
              value={statusFilter}
              options={AUDIT_STATUS_OPTIONS}
              variant="superadmin"
              onChange={(value) => {
                setStatusFilter(value)
                setPage(1)
              }}
            />
          </div>
        </div>

        {/* Dense Table */}
        <div className="overflow-x-auto">
          <table className="w-full min-w-205 text-left text-sm">
            <thead className="border-b border-slate-100 bg-slate-50/70 font-mono text-xs font-bold uppercase tracking-wider text-slate-400 dark:border-slate-800 dark:bg-slate-900/40">
              <tr>
                <th className="px-4 py-3">Timestamp</th>
                <th className="px-4 py-3">Action</th>
                <th className="px-4 py-3">Username</th>
                <th className="px-4 py-3">Details</th>
                <th className="px-4 py-3">Coords</th>
                <th className="px-4 py-3 text-right">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800/70">
              {isLoading && events.length === 0 ? (
                <tr>
                  <td colSpan={6} className="px-4 py-10 text-center text-sm text-slate-400">
                    Loading audit ledger…
                  </td>
                </tr>
              ) : events.length === 0 ? (
                <tr>
                  <td colSpan={6} className="px-4 py-10 text-center text-sm text-slate-400">
                    No audit events match your filters.
                  </td>
                </tr>
              ) : (
                events.map((event) => {
                  const info = describeAuditRecord(event)
                  return (
                    <tr
                      key={event.id}
                      className="transition-colors hover:bg-slate-50 dark:hover:bg-slate-900/40"
                    >
                      <td className="whitespace-nowrap px-4 py-3 font-mono text-xs text-slate-500 dark:text-slate-400">
                        <span className="inline-flex items-center gap-1.5">
                          <Clock className="h-3 w-3 text-slate-400" />
                          {new Date(event.timestamp).toLocaleString()}
                        </span>
                      </td>
                      <td className="whitespace-nowrap px-4 py-3 font-mono text-xs font-bold text-amber-600 dark:text-sovereign-gold">
                        {info.badge}
                      </td>
                      <td className="px-4 py-3">
                        <p className="truncate font-mono text-xs text-slate-900 dark:text-slate-100">
                          {event.username_email || 'system'}
                        </p>
                        <p className="font-mono text-xs uppercase text-slate-400">
                          {event.username_role || 'SYSTEM'}
                        </p>
                      </td>
                      <td className="px-4 py-3 text-slate-700 dark:text-slate-300">
                        {info.details}
                      </td>
                      <td className="whitespace-nowrap px-4 py-3 font-mono text-xs text-slate-500 dark:text-slate-400">
                        {info.coords}
                      </td>
                      <td className="whitespace-nowrap px-4 py-3 text-right">
                        <span
                          className={[
                            'inline-flex rounded-full px-2 py-0.5 font-mono text-xs font-bold uppercase',
                            info.status === 'SUCCESS'
                              ? 'bg-emerald-100 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300'
                              : 'bg-amber-100 text-amber-700 dark:bg-amber-950/60 dark:text-amber-300',
                          ].join(' ')}
                        >
                          {info.status}
                        </span>
                      </td>
                    </tr>
                  )
                })
              )}
            </tbody>
          </table>
        </div>

        {/* Pagination Footer */}
        {totalPages > 1 ? (
          <div className="flex items-center justify-between border-t border-slate-100 px-4 py-3 text-sm text-slate-500 dark:border-slate-800 dark:text-slate-400">
            <span>
              Page {page} of {totalPages} ({total} total events)
            </span>
            <div className="flex items-center gap-2">
              <button
                type="button"
                disabled={page <= 1}
                onClick={() => setPage((p) => Math.max(1, p - 1))}
                className="inline-flex cursor-pointer items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1.5 text-sm font-semibold hover:bg-slate-50 disabled:opacity-40 dark:border-slate-800 dark:hover:bg-slate-800"
              >
                <ChevronLeft className="h-3.5 w-3.5" />
                Prev
              </button>
              <button
                type="button"
                disabled={page >= totalPages}
                onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                className="inline-flex cursor-pointer items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1.5 text-sm font-semibold hover:bg-slate-50 disabled:opacity-40 dark:border-slate-800 dark:hover:bg-slate-800"
              >
                Next
                <ChevronRight className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>
        ) : null}
      </section>
    </div>
  )
}
