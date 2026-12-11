'use client'

import { useEffect } from 'react'
import Link from 'next/link'
import { ArrowRight, PlusCircle, Radio, ShieldCheck } from 'lucide-react'
import { useNotify } from '@/shared/components/ToastProvider'
import { broadcastTabEvent } from '@/shared/services/tab-sync-channel'
import { useUserDashboard } from '../hooks/use-user-dashboard'
import { userDeviceApi } from '../services/user-device-api'
import { isDeviceTrackerActive } from '../utils/device-helpers'
import { TrackingGuideCard } from './TrackingGuideCard'
import { useUserPortal } from './UserPortalShell'
import { UserRegisteredDeviceCard } from './UserRegisteredDeviceCard'

export function UserDashboardView() {
  const { user, setActiveTrackerCount } = useUserPortal()
  const notify = useNotify()
  const { devices, stats, isLoading, error, refetch } = useUserDashboard()

  const activeTrackerCount = devices.filter((device) =>
    isDeviceTrackerActive(device.last_seen, device.is_registered),
  ).length
  const offlineCount = Math.max(0, stats.totalDevices - activeTrackerCount)

  useEffect(() => {
    setActiveTrackerCount(activeTrackerCount)
  }, [activeTrackerCount, setActiveTrackerCount])

  const handleRingDevice = async (deviceId: string, deviceName: string) => {
    broadcastTabEvent({
      type: 'user.device_ringed',
      deviceId,
      deviceName,
      dispatched: true,
      message: `2.4 kHz siren sent to ${deviceName}.`,
    })
    notify.success('Ring dispatched', `2.4 kHz siren sent to ${deviceName}.`)
    void userDeviceApi
      .ringDevice(deviceId)
      .then((result) => {
        if (!result.dispatched) {
          notify.info(`Ring queued (${deviceName})`, result.message)
        }
      })
      .catch((err) => {
        notify.error(
          'Ring request failed',
          err instanceof Error ? err.message : 'Could not reach recovery service.',
        )
      })
  }

  return (
    <div className="w-full space-y-5">
      {/* Header Row */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="font-bold tracking-tight text-slate-900 dark:text-white text-[clamp(1.75rem,2.4cqi+1rem,2.25rem)]">
            Enrolled Devices Overview
          </h1>
          <p className="mt-1 text-base text-slate-500 dark:text-slate-400">
            Live device health, real-time Active/Offline heartbeat status, and instant recovery actions.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <Link
            href="/track"
            className="inline-flex items-center gap-2 rounded-lg border border-slate-200 bg-white px-4 py-2 text-sm font-semibold text-slate-700 shadow-2xs transition-colors hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800"
          >
            <Radio className="h-3.5 w-3.5 text-[#4E45DC] dark:text-indigo-400" />
            Open Tracker Beacon
          </Link>
          <Link
            href="/register-device"
            className="inline-flex items-center gap-2 rounded-lg bg-[#4E45DC] px-4 py-2 text-sm font-semibold text-white shadow-xs transition-colors hover:bg-[#3F37B8]"
          >
            <PlusCircle className="h-3.5 w-3.5" />
            Register Device
          </Link>
        </div>
      </div>

      {/* 3 KPI Cards */}
      <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
        <div className="rounded-xl border border-slate-200/90 bg-white p-5 shadow-2xs dark:border-slate-800 dark:bg-[#0F1623]">
          <p className="text-xs font-semibold uppercase tracking-wider text-slate-400">
            Enrolled Devices
          </p>
          <p className="mt-2.5 text-4xl font-bold tracking-tight text-slate-900 dark:text-white">
            {isLoading ? '—' : stats.totalDevices}
          </p>
          <p className="mt-2 text-sm text-slate-500 dark:text-slate-400">
            Synced live from database
          </p>
        </div>

        <div className="rounded-xl border border-slate-200/90 bg-white p-5 shadow-2xs dark:border-slate-800 dark:bg-[#0F1623]">
          <p className="text-xs font-semibold uppercase tracking-wider text-slate-400">
            Active Trackers (60s)
          </p>
          <p className="mt-2.5 text-4xl font-bold tracking-tight text-emerald-600 dark:text-emerald-400">
            {isLoading ? '—' : activeTrackerCount}
          </p>
          <p className="mt-2 text-sm text-slate-500 dark:text-slate-400">
            {offlineCount} offline
          </p>
        </div>

        <div className="rounded-xl border border-slate-200/90 bg-white p-5 shadow-2xs dark:border-slate-800 dark:bg-[#0F1623]">
          <p className="text-xs font-semibold uppercase tracking-wider text-slate-400">
            Account Status
          </p>
          <div className="mt-2.5 flex items-center gap-2">
            <ShieldCheck className="h-5 w-5 text-[#4E45DC] dark:text-indigo-400" />
            <span className="text-2xl font-bold text-slate-900 dark:text-white">
              {user?.is_active !== false ? 'Active' : 'Suspended'}
            </span>
          </div>
          <p className="mt-2.5 truncate text-sm text-slate-500 dark:text-slate-400">
            {user?.email ?? 'Verified Session'}
          </p>
        </div>
      </div>

      {/* Dismissible 3-Step Guide */}
      <TrackingGuideCard />

      {/* Registered Devices Section */}
      <section aria-label="Your Registered Devices" className="space-y-4">
        <div className="flex items-center justify-between gap-3">
          <h2 className="text-lg font-bold text-slate-900 dark:text-white">
            Your Registered Devices
          </h2>
          <Link
            href="/find-device"
            className="inline-flex items-center gap-1 text-sm font-semibold text-[#4E45DC] transition-colors hover:text-[#3F37B8] dark:text-indigo-400"
          >
            Open Live Map Finder
            <ArrowRight className="h-3.5 w-3.5" />
          </Link>
        </div>

        {error ? (
          <div className="flex items-center justify-between rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-base text-rose-700 dark:border-rose-500/30 dark:bg-rose-950/40 dark:text-rose-300">
            <span>{error.message}</span>
            <button
              type="button"
              onClick={() => void refetch()}
              className="rounded-md border border-rose-300 px-3 py-1 text-sm font-semibold hover:bg-rose-100 dark:border-rose-500/40 dark:hover:bg-rose-900/40"
            >
              Retry
            </button>
          </div>
        ) : isLoading ? (
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
            {[0, 1].map((idx) => (
              <div
                key={idx}
                className="h-56 animate-pulse rounded-xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-[#0F1623]"
              />
            ))}
          </div>
        ) : devices.length === 0 ? (
          <div className="rounded-xl border border-dashed border-slate-300 bg-white p-8 text-center dark:border-slate-700 dark:bg-[#0F1623]">
            <p className="text-base font-semibold text-slate-900 dark:text-white">
              No registered devices yet
            </p>
            <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
              Enroll your phone, tablet, or laptop to generate a pairing code and start tracking.
            </p>
            <Link
              href="/register-device"
              className="mt-4 inline-flex items-center gap-2 rounded-lg bg-[#4E45DC] px-4 py-2 text-sm font-semibold text-white hover:bg-[#3F37B8]"
            >
              <PlusCircle className="h-3.5 w-3.5" />
              Register First Device
            </Link>
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-5 md:grid-cols-2 xl:grid-cols-3">
            {devices.map((device) => (
              <UserRegisteredDeviceCard
                key={device.id}
                device={device}
                onRing={handleRingDevice}
              />
            ))}
          </div>
        )}
      </section>
    </div>
  )
}
