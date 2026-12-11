'use client'

import { useCallback, useEffect, useState } from 'react'
import Link from 'next/link'
import {
  Activity,
  ArrowUpRight,
  Clock,
  Laptop,
  LocateFixed,
  Radio,
  RefreshCw,
  Shield,
  Smartphone,
  Tablet,
  Users,
} from 'lucide-react'
import { HttpClientError } from '@/shared/services/http-client'
import { broadcastTabEvent, useTabSync } from '@/shared/services/tab-sync-channel'
import type { Device } from '@/shared/types/device.types'
import {
  saDashboardApi,
  type SuperAdminDashboardSnapshot,
} from '../services/sa-dashboard-api'
import { saDeviceApi } from '../services/sa-device-api'
import { isAbortError, isCacheFresh, saTabCache } from '../services/sa-tab-cache'
import {
  describeAuditRecord,
  formatRelativeTime,
  getDeviceColorClass,
  isDeviceOnline,
} from '../utils/sa-formatters'

export interface SuperAdminDashboardViewProps {
  onDismissBanner?: () => void
  onUpdateBroadcast?: () => void
}

const RATE_LIMIT_STORAGE_KEY = 'sa-dashboard-rate-limit-until'

export function SuperAdminDashboardView({
  onUpdateBroadcast,
}: SuperAdminDashboardViewProps) {
  const initialCache = saTabCache.getDashboard()
  const [snapshot, setSnapshot] = useState<SuperAdminDashboardSnapshot | null>(
    () => initialCache?.snapshot ?? null,
  )
  const [devices, setDevices] = useState<Device[]>(() => initialCache?.devices ?? [])
  const [isLoading, setIsLoading] = useState(!initialCache)
  const [isRefreshing, setIsRefreshing] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [rateLimitUntil, setRateLimitUntil] = useState<number>(0)
  const [nowMs, setNowMs] = useState<number>(() => Date.now())

  useEffect(() => {
    try {
      const saved = window.sessionStorage.getItem(RATE_LIMIT_STORAGE_KEY)
      if (saved) {
        const until = Number(saved)
        if (Number.isFinite(until) && until > Date.now()) {
          setRateLimitUntil(until)
        } else {
          window.sessionStorage.removeItem(RATE_LIMIT_STORAGE_KEY)
        }
      }
    } catch {
      // Ignore storage access restrictions
    }
  }, [])

  const rateLimitSeconds = Math.max(0, Math.ceil((rateLimitUntil - nowMs) / 1000))

  useEffect(() => {
    if (rateLimitUntil <= Date.now()) return
    const timer = setInterval(() => {
      const current = Date.now()
      setNowMs(current)
      if (current >= rateLimitUntil) {
        setRateLimitUntil(0)
        try {
          window.sessionStorage.removeItem(RATE_LIMIT_STORAGE_KEY)
        } catch {
          // Ignore storage restrictions
        }
        clearInterval(timer)
      }
    }, 1000)
    const rateLimitMessage =
    rateLimitSeconds > 0
      ? `Try again in ${Math.max(1, Math.ceil(rateLimitSeconds / 60))} minute(s)`
      : null

  return () => clearInterval(timer)
  }, [rateLimitUntil])

  const loadDashboard = useCallback(
    async (isManualRefresh: boolean, isCancelled?: () => boolean) => {
      const cached = saTabCache.getDashboard()
      if (!isManualRefresh && cached && isCacheFresh(cached.updatedAt)) {
        setSnapshot(cached.snapshot)
        setDevices(cached.devices)
        setIsLoading(false)
        setError(null)
        return
      }
      if (!isManualRefresh) {
        try {
          const savedLimit = Number(window.sessionStorage.getItem(RATE_LIMIT_STORAGE_KEY) || '0')
          if (cached && Number.isFinite(savedLimit) && savedLimit > Date.now()) {
            setSnapshot(cached.snapshot)
            setDevices(cached.devices)
            setIsLoading(false)
            return
          }
        } catch {
          // Ignore storage restrictions
        }
      }

      if (isManualRefresh) {
        setIsRefreshing(true)
      } else if (!cached) {
        setIsLoading(true)
      }
      setError(null)
      try {
        const { snapshot: snapshotData, devices: deviceList } = await saTabCache.fetchDashboard(
          isManualRefresh,
          async () => {
            if (isManualRefresh) {
              return saDashboardApi.refreshSnapshot()
            }
            const [nextSnapshot, nextDevices] = await Promise.all([
              saDashboardApi.getSnapshot(),
              saDeviceApi.getAllDevices(),
            ])
            return { snapshot: nextSnapshot, devices: nextDevices }
          },
        )
        if (isCancelled?.()) return
        setSnapshot(snapshotData)
        setDevices(deviceList)
        broadcastTabEvent({
          type: 'sa.snapshot_synced',
          snapshot: snapshotData,
          devices: deviceList,
        })
      } catch (err) {
        if (isCancelled?.() || isAbortError(err)) return
        if (err instanceof HttpClientError && err.status === 429) {
          const retrySec = Math.max(60, err.retryAfter ?? 60)
          const until = Date.now() + retrySec * 1000
          setRateLimitUntil(until)
          setNowMs(Date.now())
          broadcastTabEvent({ type: 'sa.rate_limit_synced', rateLimitUntil: until })
          try {
            window.sessionStorage.setItem(RATE_LIMIT_STORAGE_KEY, String(until))
          } catch {
            // Ignore storage restrictions
          }
          if (!cached && !snapshot) {
            try {
              const fallbackSnap = await saDashboardApi.getSnapshot()
              if (!isCancelled?.()) {
                setSnapshot(fallbackSnap)
                saTabCache.setDashboard(fallbackSnap, devices)
              }
            } catch {
              // Keep existing error state if snapshot itself also failed
            }
          }
          return
        }
        const message = err instanceof Error ? err.message : 'Unable to load dashboard.'
        if (!isManualRefresh && !cached && !snapshot) {
          setError(message)
        }
      } finally {
        if (!isCancelled?.()) {
          setIsLoading(false)
          setIsRefreshing(false)
        }
      }
    },
    [devices, snapshot],
  )

  useEffect(() => {
    let cancelled = false
    void loadDashboard(false, () => cancelled)
    return () => {
      cancelled = true
    }
    // Run on mount only; manual Refresh Snapshot calls loadDashboard(true) directly
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  useTabSync((event, meta) => {
    if (!meta.isRemote) return
    if (event.type === 'sa.snapshot_synced') {
      setSnapshot(event.snapshot)
      setDevices(event.devices)
      saTabCache.setDashboard(event.snapshot, event.devices)
      setIsLoading(false)
      return
    }
    if (event.type === 'sa.rate_limit_synced') {
      setRateLimitUntil(event.rateLimitUntil)
      setNowMs(Date.now())
      return
    }
    if (event.type === 'sa.user_status_changed') {
      saTabCache.patchDashboardUserActive(event.userId, event.isActive)
      setSnapshot((prev) =>
        prev
          ? {
              ...prev,
              stats: {
                ...prev.stats,
                activeUsers: Math.max(
                  0,
                  prev.stats.activeUsers + (event.isActive ? 1 : -1),
                ),
              },
            }
          : prev,
      )
    }
  })

  if (isLoading) {
    const rateLimitMessage =
    rateLimitSeconds > 0
      ? `Try again in ${Math.max(1, Math.ceil(rateLimitSeconds / 60))} minute(s)`
      : null

  return (
      <div className="w-full space-y-5">
        <div className="h-16 animate-pulse rounded-xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-[#0D131F]" />
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {[0, 1, 2, 3].map((i) => (
            <div
              key={i}
              className="h-28 animate-pulse rounded-xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-[#0D131F]"
            />
          ))}
        </div>
        <div className="h-96 animate-pulse rounded-xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-[#0D131F]" />
      </div>
    )
  }

  if (!snapshot) {
    const rateLimitMessage =
    rateLimitSeconds > 0
      ? `Try again in ${Math.max(1, Math.ceil(rateLimitSeconds / 60))} minute(s)`
      : null

  return (
      <div className="flex min-h-[60vh] flex-col items-center justify-center gap-4">
        <p className="text-base text-rose-500" role="alert">
          {error || 'Failed to load dashboard.'}
        </p>
        <button
          type="button"
          onClick={() => void loadDashboard(false)}
          className="cursor-pointer rounded-lg bg-[#F59E0B] px-4 py-2 text-sm font-bold text-slate-950"
        >
          Retry
        </button>
      </div>
    )
  }

  const { stats, recentActivity } = snapshot
  const totalAccounts = stats.totalUsers + stats.totalSuperadmins
  const activeAccounts = stats.activeUsers + stats.totalSuperadmins
  const activeTrackersCount = devices.filter((d) =>
    isDeviceOnline(d.last_seen, d.is_active),
  ).length

  const rateLimitMessage =
    rateLimitSeconds > 0
      ? `Try again in ${Math.max(1, Math.ceil(rateLimitSeconds / 60))} minute(s)`
      : null

  return (
    <div className="w-full space-y-5">
      {/* Header Row */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="font-mono text-xs font-bold uppercase tracking-wider text-amber-600 dark:text-[#F59E0B]">
            Global Fleet Overview
          </p>
          <h1 className="mt-0.5 font-bold tracking-tight text-slate-900 dark:text-white text-[clamp(1.75rem,2.4cqi+1rem,2.25rem)]">
            SuperAdmin Dashboard
          </h1>
          <p className="mt-1 text-base text-slate-500 dark:text-slate-400">
            Live directory metrics, enrolled device heartbeats, and real-time governance audit events.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <div
            className={[
              'group relative inline-flex',
              rateLimitSeconds > 0 ? 'cursor-not-allowed' : '',
            ].join(' ')}
            title={rateLimitMessage ?? 'Refresh Snapshot'}
          >
            <button
              type="button"
              disabled={rateLimitSeconds > 0}
              aria-disabled={isRefreshing || rateLimitSeconds > 0}
              onClick={() => {
                if (rateLimitSeconds > 0) return
                if (onUpdateBroadcast) {
                  onUpdateBroadcast()
                } else {
                  void loadDashboard(true)
                }
              }}
              title={rateLimitMessage ?? 'Refresh Snapshot'}
              className={[
                'inline-flex items-center gap-1.5 rounded-lg border px-3.5 py-2 text-sm font-semibold transition-colors',
                rateLimitSeconds > 0
                  ? 'pointer-events-none cursor-not-allowed border-slate-300 bg-slate-200 text-slate-500 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-400'
                  : 'cursor-pointer border-slate-200 bg-white text-slate-700 hover:bg-slate-50 dark:border-slate-800 dark:bg-[#0D131F] dark:text-slate-200 dark:hover:bg-slate-800',
              ].join(' ')}
            >
              <RefreshCw className={['h-3.5 w-3.5', isRefreshing ? 'animate-spin' : ''].join(' ')} />
              <span>Refresh Snapshot</span>
            </button>
            {rateLimitMessage ? (
              <div
                role="tooltip"
                className="pointer-events-none absolute left-1/2 top-full z-[1500] mt-2 -translate-x-1/2 whitespace-nowrap rounded-lg border border-slate-700 bg-slate-900 px-3 py-1.5 text-xs font-medium text-white opacity-0 shadow-lg transition-opacity duration-150 group-hover:opacity-100 group-focus-within:opacity-100 dark:border-slate-600 dark:bg-slate-950"
              >
                {rateLimitMessage}
              </div>
            ) : null}
          </div>

          <Link
            href="/superadmin/find-device"
            className="inline-flex items-center gap-1.5 rounded-lg bg-[#F59E0B] px-4 py-2 text-sm font-bold text-slate-950 shadow-xs transition-colors hover:bg-[#fbbf24]"
          >
            <LocateFixed className="h-3.5 w-3.5" />
            <span>Open Locate Device</span>
          </Link>

          <Link
            href="/superadmin/users"
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-4 py-2 text-sm font-semibold text-slate-700 transition-colors hover:bg-slate-50 dark:border-slate-800 dark:bg-[#0D131F] dark:text-slate-200 dark:hover:bg-slate-800"
          >
            <Users className="h-3.5 w-3.5 text-amber-600 dark:text-[#F59E0B]" />
            <span>Manage Users</span>
          </Link>
        </div>
      </div>

      {/* 4 KPI Cards */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800/90 dark:bg-[#0D131F]">
          <div className="flex items-start justify-between">
            <p className="font-mono text-xs font-bold uppercase tracking-wider text-slate-400">
              Total Accounts
            </p>
            <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-amber-500/15 text-amber-700 dark:text-[#F59E0B]">
              <Users className="h-3.5 w-3.5" />
            </span>
          </div>
          <p className="mt-2.5 text-4xl font-bold tracking-tight text-slate-900 dark:text-white">
            {totalAccounts}
          </p>
          <p className="mt-2 text-sm text-slate-500 dark:text-slate-400">
            {activeAccounts === totalAccounts
              ? 'All accounts active'
              : `${activeAccounts} accounts active`}
          </p>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800/90 dark:bg-[#0D131F]">
          <div className="flex items-start justify-between">
            <p className="font-mono text-xs font-bold uppercase tracking-wider text-slate-400">
              Enrolled Devices
            </p>
            <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-amber-500/15 text-amber-700 dark:text-[#F59E0B]">
              <Smartphone className="h-3.5 w-3.5" />
            </span>
          </div>
          <p className="mt-2.5 text-4xl font-bold tracking-tight text-slate-900 dark:text-white">
            {stats.totalDevices}
          </p>
          <p className="mt-2 text-sm text-slate-500 dark:text-slate-400">
            {stats.activeDevices} paired beacons
          </p>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800/90 dark:bg-[#0D131F]">
          <div className="flex items-start justify-between">
            <p className="font-mono text-xs font-bold uppercase tracking-wider text-slate-400">
              Active Trackers
            </p>
            <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-amber-500/15 text-amber-700 dark:text-[#F59E0B]">
              <Radio className="h-3.5 w-3.5" />
            </span>
          </div>
          <p className="mt-2.5 text-4xl font-bold tracking-tight text-slate-900 dark:text-white">
            {activeTrackersCount}
          </p>
          <p className="mt-2 text-sm text-slate-500 dark:text-slate-400">
            Heartbeat within 60s
          </p>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800/90 dark:bg-[#0D131F]">
          <div className="flex items-start justify-between">
            <p className="font-mono text-xs font-bold uppercase tracking-wider text-slate-400">
              Audit Events
            </p>
            <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-amber-500/15 text-amber-700 dark:text-[#F59E0B]">
              <Activity className="h-3.5 w-3.5" />
            </span>
          </div>
          <p className="mt-2.5 text-4xl font-bold tracking-tight text-slate-900 dark:text-white">
            {stats.totalAuditEvents}
          </p>
          <p className="mt-2 text-sm text-slate-500 dark:text-slate-400">
            Live immutable audit ledger
          </p>
        </div>
      </div>

      {/* Bottom 2-Column Split */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-[58%_minmax(0,1fr)]">
        {/* Left: Enrolled Fleet Overview */}
        <section className="overflow-hidden rounded-xl border border-slate-200 bg-white dark:border-slate-800/90 dark:bg-[#0D131F]">
          <div className="flex items-center justify-between border-b border-slate-100 px-5 py-3.5 dark:border-slate-800">
            <div className="flex items-center gap-2">
              <Shield className="h-4 w-4 text-amber-600 dark:text-[#F59E0B]" />
              <h2 className="text-base font-bold text-slate-900 dark:text-white">
                Enrolled Fleet Overview
              </h2>
            </div>
            <Link
              href="/superadmin/find-device"
              className="inline-flex items-center gap-1 text-sm font-semibold text-amber-600 hover:text-amber-500 dark:text-[#F59E0B]"
            >
              <span>Inspect Map</span>
              <ArrowUpRight className="h-3.5 w-3.5" />
            </Link>
          </div>

          {devices.length === 0 ? (
            <div className="p-8 text-center text-sm text-slate-500 dark:text-slate-400">
              No devices enrolled across user accounts yet.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[33.75rem] text-left text-sm">
                <thead className="border-b border-slate-100 bg-slate-50/70 font-mono text-xs font-bold uppercase tracking-wider text-slate-400 dark:border-slate-800 dark:bg-slate-900/40">
                  <tr>
                    <th className="px-4 py-2.5">Device</th>
                    <th className="px-4 py-2.5">Owner</th>
                    <th className="px-4 py-2.5">Status</th>
                    <th className="px-4 py-2.5">Last Fix</th>
                    <th className="px-4 py-2.5 text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800/70">
                  {devices.map((device) => {
                    const online = isDeviceOnline(device.last_seen, device.is_active)
                    const DevIcon =
                      device.device_type === 'LAPTOP'
                        ? Laptop
                        : device.device_type === 'TABLET'
                          ? Tablet
                          : Smartphone
                    const rateLimitMessage =
    rateLimitSeconds > 0
      ? `Try again in ${Math.max(1, Math.ceil(rateLimitSeconds / 60))} minute(s)`
      : null

  return (
                      <tr
                        key={device.id}
                        className="transition-colors hover:bg-slate-50 dark:hover:bg-slate-900/40"
                      >
                        <td className="px-4 py-3">
                          <div className="flex items-center gap-2.5">
                            <span
                              className={[
                                'flex h-7 w-7 shrink-0 items-center justify-center rounded-lg',
                                getDeviceColorClass(device.marker_color),
                              ].join(' ')}
                            >
                              <DevIcon className="h-3.5 w-3.5" />
                            </span>
                            <div className="min-w-0">
                              <p className="truncate font-semibold text-slate-900 dark:text-white">
                                {device.name}
                              </p>
                              <p className="font-mono text-xs text-slate-400">
                                {device.pairing_code || '—'}
                              </p>
                            </div>
                          </div>
                        </td>
                        <td className="px-4 py-3 text-slate-600 dark:text-slate-300">
                          {device.user_email || device.device_email || `User #${device.user_id}`}
                        </td>
                        <td className="px-4 py-3">
                          <span
                            className={[
                              'inline-flex rounded-full px-2 py-0.5 font-mono text-xs font-bold uppercase',
                              online
                                ? 'bg-emerald-100 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300'
                                : 'bg-slate-100 text-slate-500 dark:bg-slate-800 dark:text-slate-400',
                            ].join(' ')}
                          >
                            {online ? 'ONLINE' : 'OFFLINE'}
                          </span>
                        </td>
                        <td className="px-4 py-3 font-mono text-xs text-slate-500 dark:text-slate-400">
                          {device.last_location &&
                          device.last_location.latitude !== null &&
                          device.last_location.longitude !== null
                            ? `${device.last_location.latitude.toFixed(4)}, ${device.last_location.longitude.toFixed(4)}`
                            : 'Awaiting GPS'}
                        </td>
                        <td className="px-4 py-3 text-right">
                          <Link
                            href={`/superadmin/find-device?deviceId=${encodeURIComponent(device.id)}`}
                            className="inline-flex items-center gap-1 rounded-md border border-amber-500/40 bg-amber-500/10 px-2.5 py-1 text-xs font-semibold text-amber-700 transition-colors hover:bg-amber-500/20 dark:text-[#F59E0B]"
                          >
                            <LocateFixed className="h-3 w-3" />
                            Locate
                          </Link>
                        </td>
                      </tr>
                    )
                  })}
                </tbody>
              </table>
            </div>
          )}
        </section>

        {/* Right: Recent Activity Stream */}
        <section className="overflow-hidden rounded-xl border border-slate-200 bg-white dark:border-slate-800/90 dark:bg-[#0D131F]">
          <div className="flex items-center justify-between border-b border-slate-100 px-5 py-3.5 dark:border-slate-800">
            <div className="flex items-center gap-2">
              <Activity className="h-4 w-4 text-amber-600 dark:text-[#F59E0B]" />
              <h2 className="text-base font-bold text-slate-900 dark:text-white">
                Recent Activity Stream
              </h2>
            </div>
            <Link
              href="/superadmin/audit-log"
              className="inline-flex items-center gap-1 text-sm font-semibold text-amber-600 hover:text-amber-500 dark:text-[#F59E0B]"
            >
              <span>Full Audit Log</span>
              <ArrowUpRight className="h-3.5 w-3.5" />
            </Link>
          </div>

          <div className="max-h-[58dvh] space-y-2.5 overflow-y-auto p-4">
            {recentActivity.length === 0 ? (
              <p className="p-6 text-center text-sm text-slate-500 dark:text-slate-400">
                No recent governance events recorded.
              </p>
            ) : (
              recentActivity.map((event) => {
                const info = describeAuditRecord(event)
                const rateLimitMessage =
    rateLimitSeconds > 0
      ? `Try again in ${Math.max(1, Math.ceil(rateLimitSeconds / 60))} minute(s)`
      : null

  return (
                  <div
                    key={event.id}
                    className="rounded-lg border border-slate-200/80 bg-slate-50/70 p-3 dark:border-slate-800 dark:bg-[#0A0F1A]"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-mono text-xs font-bold uppercase tracking-wider text-amber-600 dark:text-[#F59E0B]">
                        {info.badge}
                      </span>
                      <span className="inline-flex items-center gap-1 text-xs text-slate-400">
                        <Clock className="h-3 w-3" />
                        {formatRelativeTime(event.timestamp)}
                      </span>
                    </div>
                    <p className="mt-1 text-sm font-medium text-slate-800 dark:text-slate-200">
                      {info.details}
                    </p>
                    <p className="mt-1 truncate font-mono text-xs text-slate-500 dark:text-slate-400">
                      {event.username_email || 'system'} ({event.username_role || 'SYSTEM'})
                    </p>
                  </div>
                )
              })
            )}
          </div>
        </section>
      </div>
    </div>
  )
}
