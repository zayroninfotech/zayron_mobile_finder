'use client'

import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import Link from 'next/link'
import { useSearchParams } from 'next/navigation'
import {
  Clock,
  Crosshair,
  Info,
  Laptop,
  LocateFixed,
  MapPin,
  Minus,
  Navigation,
  Plus,
  PlusCircle,
  Smartphone,
  Tablet,
  Trash2,
  X,
} from 'lucide-react'
import {
  InteractiveGoogleMap,
  type InteractiveGoogleMapHandle,
  type MapPoint,
} from '@/shared/components/InteractiveGoogleMap'
import { useNotify } from '@/shared/components/ToastProvider'
import { geolocationService } from '@/shared/services/geolocation-service'
import { broadcastTabEvent, useTabSync } from '@/shared/services/tab-sync-channel'
import type { Device } from '@/shared/types/device.types'
import type { LocationUpdate } from '@/shared/types/location.types'
import type { UserActivityEvent } from '@/shared/types/user.types'
import { userDeviceApi } from '../services/user-device-api'
import { userLocationApi } from '../services/user-location-api'
import { isUserCacheFresh, userTabCache } from '../services/user-tab-cache'
import {
  formatRelativeTime,
  getMarkerStyle,
  isDeviceTrackerActive,
} from '../utils/device-helpers'
import { TrackingGuideCard } from './TrackingGuideCard'
import { useUserPortal } from './UserPortalShell'

const BROWSER_TARGET_ID = '__browser__'

function describeUserEvent(event: UserActivityEvent): {
  title: string
  details: string
  coords: string
  status: 'SUCCESS' | 'OFFLINE'
} {
  const meta = event.metadata ?? {}
  const lat = typeof meta.latitude === 'string' || typeof meta.latitude === 'number'
    ? Number(meta.latitude)
    : null
  const lng = typeof meta.longitude === 'string' || typeof meta.longitude === 'number'
    ? Number(meta.longitude)
    : null
  const acc =
    meta.accuracy_meters !== null && meta.accuracy_meters !== undefined
      ? `±${Math.round(Number(meta.accuracy_meters))}m`
      : null
  const coords =
    lat !== null && lng !== null && Number.isFinite(lat) && Number.isFinite(lng)
      ? `${lat.toFixed(4)}, ${lng.toFixed(4)}`
      : '—'

  switch (event.action) {
    case 'user.location.updated':
      return {
        title: 'GPS Fix',
        details: meta.device_name
          ? `Saved ${String(meta.device_name)} location${acc ? ` (${acc})` : ''}`
          : `Saved browser location${acc ? ` (${acc})` : ''}`,
        coords,
        status: 'SUCCESS',
      }
    case 'user.login_location.recorded':
      return {
        title: 'GPS Fix',
        details:
          meta.capture_status === 'CAPTURED'
            ? `Saved login browser location${acc ? ` (${acc})` : ''}`
            : `Login location status: ${String(meta.capture_status || 'recorded')}`,
        coords,
        status: meta.capture_status === 'CAPTURED' ? 'SUCCESS' : 'OFFLINE',
      }
    case 'user.device.ring.requested':
      return {
        title: 'Acoustic Siren',
        details: `Dispatched RING command to ${String(meta.device_name || 'device')} (tracker offline)`,
        coords: '—',
        status: 'OFFLINE',
      }
    case 'user.device.enrolled':
      return {
        title: 'Device Enrolled',
        details: `Registered ${String(meta.device_type || 'device').toLowerCase()} with pairing code ${String(meta.pairing_code || '')}`,
        coords: '—',
        status: 'SUCCESS',
      }
    case 'user.location_history.cleared':
      return {
        title: 'History Cleared',
        details: `Cleared ${String(meta.cleared_count ?? 0)} saved location fixes`,
        coords: '—',
        status: 'SUCCESS',
      }
    case 'user.login.succeeded':
      return {
        title: 'Sign In',
        details: 'Signed in to User Portal',
        coords: '—',
        status: 'SUCCESS',
      }
    case 'user.profile.updated':
      return {
        title: 'Profile Updated',
        details: 'Updated account preferences',
        coords: '—',
        status: 'SUCCESS',
      }
    case 'user.devices.viewed':
      return {
        title: 'Fleet Sync',
        details: `Synced ${String(meta.result_count ?? 0)} registered device(s) from database`,
        coords: '—',
        status: 'SUCCESS',
      }
    case 'user.location_consent.changed':
      return {
        title: 'Consent Updated',
        details: meta.consented ? 'Enabled location sharing consent' : 'Revoked location sharing consent',
        coords: '—',
        status: 'SUCCESS',
      }
    default:
      return {
        title: event.action.replaceAll('.', ' '),
        details: event.action,
        coords,
        status: 'SUCCESS',
      }
  }
}

export function UserFindDeviceView() {
  const searchParams = useSearchParams()
  const initialDeviceParam = searchParams.get('deviceId')
  const notify = useNotify()
  const { isDark, setActiveTrackerCount } = useUserPortal()
  const mapRef = useRef<InteractiveGoogleMapHandle | null>(null)

  const initialFinderCache = userTabCache.getFinder()
  const [devices, setDevices] = useState<Device[]>(initialFinderCache?.devices ?? [])
  const [locations, setLocations] = useState<LocationUpdate[]>(initialFinderCache?.locations ?? [])
  const [events, setEvents] = useState<UserActivityEvent[]>(initialFinderCache?.events ?? [])
  const [consented, setConsented] = useState(initialFinderCache?.consented ?? false)
  const [adminDisabled, setAdminDisabled] = useState(initialFinderCache?.adminDisabled ?? false)
  const [selectedTargetId, setSelectedTargetId] = useState<string>(
    initialDeviceParam || BROWSER_TARGET_ID,
  )
  const [selectedFixId, setSelectedFixId] = useState<string | null>(null)
  const [isLoading, setIsLoading] = useState(!initialFinderCache)
  const [isLocating, setIsLocating] = useState(false)
  const [isClearing, setIsClearing] = useState(false)
  const [showPermissionBanner, setShowPermissionBanner] = useState(true)
  const [showRollingNotice, setShowRollingNotice] = useState(true)

  const loadFinderData = useCallback(
    async (force = true, isCancelled?: () => boolean) => {
      const cached = userTabCache.getFinder()
      if (!force && isUserCacheFresh(cached?.updatedAt)) {
        if (!isCancelled?.()) setIsLoading(false)
        return
      }
      try {
        if (!cached) setIsLoading(true)
        const nextData = await userTabCache.fetchFinder(force, async () => {
          const [deviceList, historyRes, consentInfo] = await Promise.all([
            userDeviceApi.getDevices(),
            userLocationApi.getHistory(),
            userLocationApi.getConsent(),
          ])
          return {
            devices: deviceList,
            locations: historyRes.locations,
            events: historyRes.events ?? [],
            consented: Boolean(consentInfo.consented),
            adminDisabled: Boolean(consentInfo.admin_disabled),
          }
        })
        if (isCancelled?.()) return
        setDevices(nextData.devices)
        setLocations(nextData.locations)
        setEvents(nextData.events)
        setConsented(nextData.consented)
        setAdminDisabled(nextData.adminDisabled)
        setActiveTrackerCount(
          nextData.devices.filter((d) => isDeviceTrackerActive(d.last_seen, d.is_active)).length,
        )
        if (initialDeviceParam && nextData.devices.some((d) => d.id === initialDeviceParam)) {
          setSelectedTargetId(initialDeviceParam)
        }
      } catch (err) {
        if (isCancelled?.()) return
        if (!cached) {
          notify.error(
            'Could not load device finder',
            err instanceof Error ? err.message : 'Please try again.',
          )
        }
      } finally {
        if (!isCancelled?.()) setIsLoading(false)
      }
    },
    [initialDeviceParam, notify, setActiveTrackerCount],
  )

  useEffect(() => {
    let cancelled = false
    const cached = userTabCache.getFinder()
    if (isUserCacheFresh(cached?.updatedAt)) {
      setIsLoading(false)
      return () => {
        cancelled = true
      }
    }
    const timer = setTimeout(() => {
      if (!cancelled) void loadFinderData(false, () => cancelled)
    }, 120)
    return () => {
      cancelled = true
      clearTimeout(timer)
    }
  }, [loadFinderData])

  const validPoints = useMemo<MapPoint[]>(() => {
    const valid = locations.filter(
      (loc): loc is LocationUpdate & { latitude: number; longitude: number } =>
        loc.latitude !== null && loc.longitude !== null,
    )
    return valid.map((loc, idx) => ({
      id: loc.id,
      latitude: loc.latitude,
      longitude: loc.longitude,
      accuracy_meters: loc.accuracy_meters,
      created_at: loc.created_at,
      stepNumber: valid.length - idx,
      label:
        selectedTargetId === BROWSER_TARGET_ID
          ? 'My Current Browser'
          : devices.find((d) => d.id === selectedTargetId)?.name || 'Tracked Device',
    }))
  }, [locations, selectedTargetId, devices])

  const activeFix = useMemo(
    () => validPoints.find((pt) => pt.id === selectedFixId) ?? validPoints[0] ?? null,
    [validPoints, selectedFixId],
  )

  const selectedDevice = useMemo(
    () =>
      selectedTargetId === BROWSER_TARGET_ID
        ? null
        : devices.find((d) => d.id === selectedTargetId) ?? null,
    [devices, selectedTargetId],
  )

  const selectedTargetTitle = selectedDevice
    ? `${selectedDevice.name} — Live GPS`
    : 'My Current Browser — Live GPS'

  useTabSync((event, meta) => {
    if (!meta.isRemote) return
    if (event.type === 'user.device_enrolled') {
      setDevices((prev) =>
        prev.some((d) => d.id === event.rawDevice.id) ? prev : [event.rawDevice, ...prev],
      )
      return
    }
    if (event.type === 'user.location_captured') {
      setConsented(true)
      setLocations((prev) =>
        [event.location, ...prev.filter((item) => item.id !== event.location.id)].slice(0, 5),
      )
      setSelectedFixId(event.location.id)
      return
    }
    if (event.type === 'user.location_reconciled') {
      setLocations((prev) =>
        prev.map((item) => (item.id === event.optimisticId ? event.location : item)),
      )
      setSelectedFixId((prev) => (prev === event.optimisticId ? event.location.id : prev))
      return
    }
    if (event.type === 'user.location_cleared') {
      setLocations([])
      setSelectedFixId(null)
    }
  })

  const handleLocateAndSave = async () => {
    if (isLocating) return
    if (adminDisabled) {
      notify.error(
        'Location sharing disabled',
        'Location sharing is restricted by account policy.',
      )
      return
    }
    setIsLocating(true)
    try {
      const pos = await geolocationService.getCurrentPosition()
      const optimisticId = `opt-${Date.now()}`
      const optimisticLocation: LocationUpdate = {
        id: optimisticId,
        login_count: null,
        latitude: Number(pos.latitude.toFixed(7)),
        longitude: Number(pos.longitude.toFixed(7)),
        accuracy_meters: Number.isFinite(pos.accuracy) ? Number(pos.accuracy.toFixed(2)) : null,
        capture_status: 'CAPTURED',
        created_at: new Date().toISOString(),
      }
      const prevLocations = locations
      const prevConsented = consented

      // Update current tab + broadcast immediately across all tabs before waiting on server
      setConsented(true)
      setLocations((prev) => [optimisticLocation, ...prev].slice(0, 5))
      setSelectedFixId(optimisticId)
      mapRef.current?.flyTo(pos.latitude, pos.longitude, 15)
      broadcastTabEvent({
        type: 'user.location_captured',
        location: optimisticLocation,
        optimisticId,
      })
      setIsLocating(false)
      notify.success(
        'GPS fix captured',
        `Saved ${pos.latitude.toFixed(5)}, ${pos.longitude.toFixed(5)}.`,
      )

      void (async () => {
        try {
          if (!prevConsented) {
            const consent = await userLocationApi.updateConsent(true)
            setConsented(consent.consented)
          }
          const saved = await userLocationApi.updateLocation({
            latitude: pos.latitude,
            longitude: pos.longitude,
            accuracy_meters: pos.accuracy ?? null,
          })
          setLocations((prev) =>
            prev.map((item) => (item.id === optimisticId ? saved.location : item)),
          )
          setSelectedFixId((prev) => (prev === optimisticId ? saved.location.id : prev))
          userTabCache.invalidateData()
          broadcastTabEvent({
            type: 'user.location_reconciled',
            optimisticId,
            location: saved.location,
          })
        } catch (err) {
          setConsented(prevConsented)
          setLocations(prevLocations)
          setSelectedFixId(prevLocations[0]?.id ?? null)
          notify.error(
            'Server location sync failed',
            err instanceof Error ? err.message : 'Unable to persist GPS coordinate.',
          )
        }
      })()
    } catch (err) {
      setIsLocating(false)
      notify.error(
        'Location capture failed',
        err instanceof Error
          ? err.message
          : 'Enable browser location permissions in your address bar and retry.',
      )
    }
  }

  const handleClearHistory = () => {
    if (isClearing) return
    const prevLocations = locations
    const prevFixId = selectedFixId

    // Broadcast clear to all tabs immediately without waiting on server latency
    setSelectedFixId(null)
    setLocations([])
    userTabCache.invalidateData()
    broadcastTabEvent({
      type: 'user.location_cleared',
      cleared: prevLocations.length,
    })
    notify.info(
      'Rolling history cleared',
      prevLocations.length > 0
        ? `Removed ${prevLocations.length} saved GPS coordinate fix${prevLocations.length === 1 ? '' : 'es'}.`
        : 'No stored coordinates to clear.',
    )

    setIsClearing(true)
    void userLocationApi
      .clearHistory()
      .catch((err) => {
        setLocations(prevLocations)
        setSelectedFixId(prevFixId)
        notify.error(
          'Failed to clear history',
          err instanceof Error ? err.message : 'Unable to clear location history.',
        )
      })
      .finally(() => {
        setIsClearing(false)
      })
  }

  const totalTargets = 1 + devices.length

  return (
    <div className="w-full space-y-5">
      {/* Header Row */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-xs font-bold uppercase tracking-wider text-[#4E45DC] dark:text-indigo-400">
            Live Map Locator
          </p>
          <h1 className="mt-0.5 font-bold tracking-tight text-slate-900 dark:text-white text-[clamp(1.75rem,2.4cqi+1rem,2.25rem)]">
            Find My Device
          </h1>
          <p className="mt-1 text-base text-slate-500 dark:text-slate-400">
            Track real-time GPS fixes, inspect your rolling 5-point trail, and dispatch remote acoustic commands.
          </p>
        </div>
        <Link
          href="/register-device"
          className="inline-flex items-center gap-2 self-start rounded-lg border border-slate-200 bg-white px-4 py-2 text-sm font-semibold text-slate-800 shadow-2xs transition-colors hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100 dark:hover:bg-slate-800"
        >
          <PlusCircle className="h-3.5 w-3.5 text-[#4E45DC] dark:text-indigo-400" />
          Register Device
        </Link>
      </div>

      {/* Location Permission Notice */}
      {showPermissionBanner ? (
        <div className="flex items-start justify-between gap-3 rounded-xl border border-indigo-200/80 bg-indigo-50/50 px-4 py-3 dark:border-indigo-500/30 dark:bg-indigo-950/30">
          <div className="flex items-start gap-2.5">
            <Info className="mt-0.5 h-4 w-4 shrink-0 text-[#4E45DC] dark:text-indigo-400" />
            <div>
              <p className="text-sm font-semibold text-slate-900 dark:text-white">
                Why Location Permission Is Requested
              </p>
              <p className="mt-0.5 text-sm text-slate-600 dark:text-slate-300">
                ZayroFinder requests your browser geolocation to center the live map on your real position first. If blocked, re-enable Location from the lock icon in your browser address bar.
              </p>
            </div>
          </div>
          <button
            type="button"
            aria-label="Dismiss permission banner"
            onClick={() => setShowPermissionBanner(false)}
            className="cursor-pointer rounded-md p-1 text-slate-400 hover:bg-indigo-100 hover:text-slate-700 dark:hover:bg-indigo-900/50 dark:hover:text-slate-200"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      ) : null}

      {/* Main 2-Column Grid */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-[32%_minmax(0,1fr)]">
        {/* Left Column */}
        <div className="min-w-0 space-y-4">
          {/* Tracked Targets */}
          <section className="rounded-xl border border-slate-200/90 bg-white p-4 shadow-2xs dark:border-slate-800 dark:bg-[#0F1623]">
            <div className="mb-3 flex items-center justify-between">
              <h2 className="text-sm font-bold text-slate-900 dark:text-white">
                Tracked Targets
              </h2>
              <span className="text-xs font-medium text-slate-400">
                {totalTargets} available
              </span>
            </div>

            <div className="space-y-2">
              <button
                type="button"
                onClick={() => {
                  setSelectedTargetId(BROWSER_TARGET_ID)
                  setSelectedFixId(null)
                }}
                className={[
                  'flex w-full cursor-pointer items-center justify-between gap-2 rounded-xl border p-2.5 text-left transition-all',
                  selectedTargetId === BROWSER_TARGET_ID
                    ? 'border-[#4E45DC]/60 bg-indigo-50/70 ring-1 ring-[#4E45DC]/20 dark:border-indigo-400/50 dark:bg-indigo-950/40'
                    : 'border-slate-200/80 bg-white hover:bg-slate-50 dark:border-slate-800 dark:bg-slate-900/40 dark:hover:bg-slate-800/60',
                ].join(' ')}
              >
                <div className="flex min-w-0 items-center gap-2.5">
                  <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-[#4E45DC] text-white">
                    <Navigation className="h-4 w-4" />
                  </span>
                  <div className="min-w-0">
                    <p className="truncate text-sm font-semibold text-slate-900 dark:text-white">
                      My Current Browser
                    </p>
                    <p className="text-xs text-slate-500 dark:text-slate-400">
                      {validPoints.length} / 5 saved fixes
                    </p>
                  </div>
                </div>
                <span
                  className={[
                    'rounded-full px-2 py-0.5 text-xs font-bold uppercase',
                    consented && validPoints.length > 0
                      ? 'bg-emerald-100 text-emerald-700 dark:bg-emerald-950/70 dark:text-emerald-300'
                      : 'bg-slate-100 text-slate-500 dark:bg-slate-800 dark:text-slate-400',
                  ].join(' ')}
                >
                  {consented && validPoints.length > 0 ? 'LIVE' : 'STANDBY'}
                </span>
              </button>

              {devices.map((device) => {
                const isSelected = selectedTargetId === device.id
                const isOnline = isDeviceTrackerActive(device.last_seen, device.is_active)
                const marker = getMarkerStyle(device.marker_color)
                const Icon =
                  device.device_type === 'LAPTOP'
                    ? Laptop
                    : device.device_type === 'TABLET'
                      ? Tablet
                      : Smartphone

                return (
                  <button
                    key={device.id}
                    type="button"
                    onClick={() => {
                      setSelectedTargetId(device.id)
                      setSelectedFixId(null)
                    }}
                    className={[
                      'flex w-full cursor-pointer items-center justify-between gap-2 rounded-xl border p-2.5 text-left transition-all',
                      isSelected
                        ? 'border-[#4E45DC]/60 bg-indigo-50/70 ring-1 ring-[#4E45DC]/20 dark:border-indigo-400/50 dark:bg-indigo-950/40'
                        : 'border-slate-200/80 bg-white hover:bg-slate-50 dark:border-slate-800 dark:bg-slate-900/40 dark:hover:bg-slate-800/60',
                    ].join(' ')}
                  >
                    <div className="flex min-w-0 items-center gap-2.5">
                      <span
                        className={[
                          'flex h-8 w-8 shrink-0 items-center justify-center rounded-lg',
                          marker.badgeBg,
                        ].join(' ')}
                      >
                        <Icon className="h-4 w-4" />
                      </span>
                      <div className="min-w-0">
                        <p className="truncate text-sm font-semibold text-slate-900 dark:text-white">
                          {device.name}
                        </p>
                        <p className="truncate font-mono text-xs text-slate-500 dark:text-slate-400">
                          {device.pairing_code ? `${device.pairing_code} · ` : ''}{device.saved_fixes_count ?? validPoints.length}/5 fixes
                        </p>
                      </div>
                    </div>
                    <span
                      className={[
                        'rounded-full px-2 py-0.5 text-xs font-bold uppercase',
                        isOnline
                          ? 'bg-emerald-100 text-emerald-700 dark:bg-emerald-950/70 dark:text-emerald-300'
                          : 'bg-slate-100 text-slate-500 dark:bg-slate-800 dark:text-slate-400',
                      ].join(' ')}
                    >
                      {isOnline ? 'LIVE' : 'OFFLINE'}
                    </span>
                  </button>
                )
              })}
            </div>
          </section>

          {/* Compact 3-Step Guide */}
          <TrackingGuideCard compact storageKey="zf-finder-guide-dismissed" />

          {/* Rolling 5-Fix Trail */}
          <section className="rounded-xl border border-slate-200/90 bg-white p-4 shadow-2xs dark:border-slate-800 dark:bg-[#0F1623]">
            <div className="mb-3 flex items-center justify-between">
              <h2 className="text-sm font-bold text-slate-900 dark:text-white">
                Rolling 5-Fix Trail
              </h2>
              <span className="font-mono text-xs font-semibold text-slate-400">
                {validPoints.length} / 5
              </span>
            </div>

            {showRollingNotice ? (
              <div className="mb-3 flex items-start justify-between gap-2 rounded-lg border border-slate-200/80 bg-slate-50/70 p-2.5 text-xs leading-relaxed text-slate-500 dark:border-slate-800 dark:bg-slate-900/50 dark:text-slate-400">
                <p>
                  Rolling 5-Fix Storage: only the 5 most recent coordinates are retained automatically; saving a 6th fix rotates out the oldest.
                </p>
                <button
                  type="button"
                  aria-label="Dismiss rolling storage notice"
                  onClick={() => setShowRollingNotice(false)}
                  className="shrink-0 cursor-pointer rounded p-0.5 text-slate-400 hover:text-slate-700 dark:hover:text-slate-200"
                >
                  <X className="h-3 w-3" />
                </button>
              </div>
            ) : null}

            {isLoading ? (
              <div className="space-y-2">
                {[0, 1].map((i) => (
                  <div
                    key={i}
                    className="h-12 animate-pulse rounded-lg bg-slate-100 dark:bg-slate-800/60"
                  />
                ))}
              </div>
            ) : validPoints.length === 0 ? (
              <p className="rounded-lg border border-dashed border-slate-200 p-4 text-center text-sm text-slate-500 dark:border-slate-700 dark:text-slate-400">
                No saved GPS fixes yet. Click Locate & Save above the map to store your first coordinate.
              </p>
            ) : (
              <div className="space-y-2">
                {validPoints.map((pt) => {
                  const isActive = activeFix?.id === pt.id
                  return (
                    <button
                      key={pt.id}
                      type="button"
                      onClick={() => {
                        setSelectedFixId(pt.id)
                        mapRef.current?.flyTo(pt.latitude, pt.longitude, 15)
                      }}
                      className={[
                        'flex w-full cursor-pointer items-center justify-between gap-2 rounded-xl border px-3 py-2.5 text-left transition-all',
                        isActive
                          ? 'border-[#4E45DC]/60 bg-indigo-50/60 ring-1 ring-[#4E45DC]/15 dark:border-indigo-400/50 dark:bg-indigo-950/30'
                          : 'border-slate-200/80 bg-white hover:bg-slate-50 dark:border-slate-800 dark:bg-slate-900/30 dark:hover:bg-slate-800/50',
                      ].join(' ')}
                    >
                      <div className="flex min-w-0 items-center gap-2.5">
                        <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-[#4E45DC] text-xs font-bold text-white">
                          {pt.stepNumber}
                        </span>
                        <div className="min-w-0">
                          <p className="truncate font-mono text-sm font-semibold text-slate-900 dark:text-slate-100">
                            {pt.latitude.toFixed(5)}, {pt.longitude.toFixed(5)}
                          </p>
                          <p className="text-xs text-slate-500 dark:text-slate-400">
                            {new Date(pt.created_at).toLocaleTimeString()}
                            {pt.accuracy_meters
                              ? ` · ±${Math.round(pt.accuracy_meters)}m`
                              : ''}
                          </p>
                        </div>
                      </div>
                      <MapPin className="h-3.5 w-3.5 shrink-0 text-slate-400" />
                    </button>
                  )
                })}
              </div>
            )}

            <div className="mt-3 flex justify-end">
              <button
                type="button"
                disabled={isClearing}
                onClick={() => void handleClearHistory()}
                className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-sm font-semibold text-rose-600 transition-colors hover:bg-rose-100 disabled:opacity-50 dark:border-rose-500/30 dark:bg-rose-950/40 dark:text-rose-300"
              >
                <Trash2 className="h-3.5 w-3.5" />
                {isClearing ? 'Clearing…' : 'Clear History'}
              </button>
            </div>
          </section>
        </div>

        {/* Right Column */}
        <div className="min-w-0 flex flex-col space-y-5">
          {/* Map & Controls Card */}
          <section className="flex flex-1 flex-col overflow-hidden rounded-xl border border-slate-200/90 bg-white shadow-2xs dark:border-slate-800 dark:bg-[#0F1623]">
            <div className="border-b border-slate-100 p-4 dark:border-slate-800">
              <div className="flex items-center gap-3">
                <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-[#4E45DC] text-white">
                  <LocateFixed className="h-4 w-4" />
                </span>
                <div className="min-w-0">
                  <h2 className="truncate text-base font-bold text-slate-900 dark:text-white">
                    {selectedTargetTitle}
                  </h2>
                  <p className="truncate font-mono text-sm text-slate-500 dark:text-slate-400">
                    {activeFix
                      ? `${activeFix.latitude.toFixed(5)}, ${activeFix.longitude.toFixed(5)}${activeFix.accuracy_meters ? ` · ±${Math.round(activeFix.accuracy_meters)}m` : ''}`
                      : 'No active GPS coordinates yet'}
                  </p>
                </div>
              </div>
            </div>

            <div className="relative flex flex-1 flex-col min-h-[24rem]">
              <InteractiveGoogleMap
                ref={mapRef}
                points={validPoints}
                selectedPointId={activeFix?.id}
                accentHex="#4E45DC"
                isDark={isDark}
                heightClassName="h-full flex-1 min-h-[24rem]"
                onSelectPoint={(ptId) => setSelectedFixId(ptId)}
              />
              <div
                role="group"
                aria-label="Map controls"
                className="absolute right-3 top-3 z-20 flex flex-col gap-2 rounded-xl border border-slate-200/80 bg-white/95 p-1.5 shadow-lg backdrop-blur-sm dark:border-slate-700 dark:bg-slate-900/95"
              >
                <button
                  type="button"
                  disabled={isLocating}
                  onClick={() => void handleLocateAndSave()}
                  className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg bg-[#4E45DC] px-3.5 py-2 text-sm font-semibold text-white shadow-xs transition-colors hover:bg-[#3F37B8] disabled:opacity-60"
                >
                  <LocateFixed className="h-3.5 w-3.5" />
                  {isLocating ? 'Locating…' : 'Locate'}
                </button>

                <div className="inline-flex overflow-hidden rounded-lg border border-slate-200 bg-white shadow-xs dark:border-slate-700 dark:bg-slate-900">
                  <button
                    type="button"
                    aria-label="Recenter map"
                    title="Recenter map"
                    onClick={() => mapRef.current?.recenter()}
                    className="cursor-pointer border-r border-slate-200 px-2.5 py-2 text-slate-500 transition-colors hover:bg-slate-50 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
                  >
                    <Crosshair className="h-3.5 w-3.5" />
                  </button>
                  <button
                    type="button"
                    aria-label="Zoom in"
                    onClick={() => mapRef.current?.zoomIn()}
                    className="cursor-pointer border-r border-slate-200 px-2.5 py-2 text-slate-700 transition-colors hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
                  >
                    <Plus className="h-3.5 w-3.5" />
                  </button>
                  <button
                    type="button"
                    aria-label="Zoom out"
                    onClick={() => mapRef.current?.zoomOut()}
                    className="cursor-pointer px-2.5 py-2 text-slate-700 transition-colors hover:bg-slate-50 dark:text-slate-200 dark:hover:bg-slate-800"
                  >
                    <Minus className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            </div>
          </section>

          {/* Alert & Sound History Table */}
          <section className="overflow-hidden rounded-xl border border-slate-200/90 bg-white shadow-2xs dark:border-slate-800 dark:bg-[#0F1623]">
            <div className="flex items-center justify-between border-b border-slate-100 px-5 py-3.5 dark:border-slate-800">
              <h2 className="text-base font-bold text-slate-900 dark:text-white">
                Alert &amp; Sound History
              </h2>
              <span className="text-xs font-medium text-slate-400">
                Live database stream
              </span>
            </div>

            {events.length === 0 ? (
              <div className="p-6 text-center text-sm text-slate-500 dark:text-slate-400">
                No location or recovery events recorded yet.
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full min-w-[37.5rem] text-left text-sm">
                  <thead className="border-b border-slate-100 bg-slate-50/70 text-xs font-bold uppercase tracking-wider text-slate-400 dark:border-slate-800 dark:bg-slate-900/50">
                    <tr>
                      <th className="px-4 py-2.5">Event</th>
                      <th className="px-4 py-2.5">Details</th>
                      <th className="px-4 py-2.5">Coordinates</th>
                      <th className="px-4 py-2.5">Status</th>
                      <th className="px-4 py-2.5 text-right">Time</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80">
                    {events.map((event) => {
                      const info = describeUserEvent(event)
                      return (
                        <tr
                          key={event.id}
                          className="transition-colors hover:bg-slate-50/70 dark:hover:bg-slate-900/40"
                        >
                          <td className="whitespace-nowrap px-4 py-3 font-semibold text-slate-900 dark:text-slate-100">
                            {info.title}
                          </td>
                          <td className="px-4 py-3 text-slate-600 dark:text-slate-300">
                            {info.details}
                          </td>
                          <td className="whitespace-nowrap px-4 py-3 font-mono text-xs text-slate-500 dark:text-slate-400">
                            {info.coords}
                          </td>
                          <td className="whitespace-nowrap px-4 py-3">
                            <span
                              className={[
                                'inline-flex rounded-full px-2 py-0.5 text-xs font-bold uppercase',
                                info.status === 'SUCCESS'
                                  ? 'bg-emerald-100 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300'
                                  : 'bg-amber-100 text-amber-700 dark:bg-amber-950/60 dark:text-amber-300',
                              ].join(' ')}
                            >
                              {info.status}
                            </span>
                          </td>
                          <td className="whitespace-nowrap px-4 py-3 text-right text-xs text-slate-400">
                            <span className="inline-flex items-center gap-1">
                              <Clock className="h-3 w-3" />
                              {formatRelativeTime(event.timestamp)}
                            </span>
                          </td>
                        </tr>
                      )
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </section>
        </div>
      </div>
    </div>
  )
}
