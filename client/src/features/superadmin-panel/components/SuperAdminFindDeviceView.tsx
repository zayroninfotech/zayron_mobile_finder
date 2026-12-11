'use client'

import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { useSearchParams } from 'next/navigation'
import {
  Crosshair,
  Info,
  Laptop,
  LocateFixed,
  MapPin,
  Minus,
  Navigation,
  Plus,
  Search,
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
import { userLocationApi } from '@/features/user-panel/services/user-location-api'
import { saDeviceApi } from '../services/sa-device-api'
import { saLocationApi } from '../services/sa-location-api'
import { isAbortError, isCacheFresh, saTabCache } from '../services/sa-tab-cache'
import { getDeviceColorClass, isDeviceOnline } from '../utils/sa-formatters'
import { useSuperAdminPortal } from './SuperAdminPortalShell'

const OPERATOR_SELF_ID = '__operator_self__'
const ACCOUNT_TARGET_PREFIX = '__user_'

export function SuperAdminFindDeviceView() {
  const searchParams = useSearchParams()
  const initialDeviceParam = searchParams.get('deviceId') || searchParams.get('device')
  const initialUserIdParam = searchParams.get('userId')
  const initialUserEmailParam = searchParams.get('userEmail')
  const notify = useNotify()
  const { isDark } = useSuperAdminPortal()
  const mapRef = useRef<InteractiveGoogleMapHandle | null>(null)

  const initialLocateCache = saTabCache.getLocate()
  const [devices, setDevices] = useState<Device[]>(() => initialLocateCache?.devices ?? [])
  const [selfLocations, setSelfLocations] = useState<LocationUpdate[]>(
    () => initialLocateCache?.selfLocations ?? [],
  )
  const [deviceLocations, setDeviceLocations] = useState<LocationUpdate[]>([])
  const [searchQuery, setSearchQuery] = useState('')
  const [selectedTargetId, setSelectedTargetId] = useState<string>(
    initialDeviceParam ||
    (initialUserIdParam ? `${ACCOUNT_TARGET_PREFIX}${initialUserIdParam}` : OPERATOR_SELF_ID),
  )
  const [selectedFixId, setSelectedFixId] = useState<string | null>(null)
  const [isLoading, setIsLoading] = useState(!initialLocateCache)
  const [isLocating, setIsLocating] = useState(false)
  const [isClearing, setIsClearing] = useState(false)
  const [showPermissionBanner, setShowPermissionBanner] = useState(true)
  const [showRollingNotice, setShowRollingNotice] = useState(true)

  const applyInitialTarget = useCallback(
    (allDevices: Device[]) => {
      if (initialDeviceParam && allDevices.some((d) => d.id === initialDeviceParam)) {
        setSelectedTargetId(initialDeviceParam)
      } else if (initialUserIdParam) {
        const matchedDevice = allDevices.find(
          (d) => String(d.user_id) === String(initialUserIdParam),
        )
        if (matchedDevice) {
          setSelectedTargetId(matchedDevice.id)
        } else {
          setSelectedTargetId(`${ACCOUNT_TARGET_PREFIX}${initialUserIdParam}`)
        }
      }
    },
    [initialDeviceParam, initialUserIdParam],
  )

  const loadInitialData = useCallback(
    async (isCancelled?: () => boolean) => {
      const cached = saTabCache.getLocate()
      if (cached && isCacheFresh(cached.updatedAt)) {
        setDevices(cached.devices)
        setSelfLocations(cached.selfLocations)
        applyInitialTarget(cached.devices)
        setIsLoading(false)
        return
      }

      try {
        if (!cached) setIsLoading(true)
        const { devices: allDevices, selfLocations: nextSelfLocations } =
          await saTabCache.fetchLocate(async () => {
            const [fetchedDevices, selfHistory] = await Promise.all([
              saDeviceApi.getAllDevices(),
              userLocationApi.getHistory('SUPERADMIN').catch(() => ({
                consented: false,
                locations: [] as LocationUpdate[],
              })),
            ])
            return { devices: fetchedDevices, selfLocations: selfHistory.locations }
          })
        if (isCancelled?.()) return
        setDevices(allDevices)
        setSelfLocations(nextSelfLocations)
        applyInitialTarget(allDevices)
      } catch (err) {
        if (isCancelled?.() || isAbortError(err)) return
        if (cached) {
          setDevices(cached.devices)
          setSelfLocations(cached.selfLocations)
          applyInitialTarget(cached.devices)
          return
        }
        notify.error(
          'Locate Device load failed',
          err instanceof Error ? err.message : 'Unable to fetch devices.',
        )
      } finally {
        if (!isCancelled?.()) {
          setIsLoading(false)
        }
      }
    },
    [applyInitialTarget, notify],
  )

  useEffect(() => {
    let cancelled = false
    void loadInitialData(() => cancelled)
    return () => {
      cancelled = true
    }
  }, [loadInitialData])

  const selectedUserId = selectedTargetId.startsWith(ACCOUNT_TARGET_PREFIX)
    ? selectedTargetId.slice(ACCOUNT_TARGET_PREFIX.length)
    : null

  const selectedDevice = useMemo(
    () =>
      selectedTargetId === OPERATOR_SELF_ID || selectedTargetId.startsWith(ACCOUNT_TARGET_PREFIX)
        ? null
        : devices.find((d) => d.id === selectedTargetId) ?? null,
    [devices, selectedTargetId],
  )

  const fetchSelectedDeviceLocations = useCallback(async (device: Device | null) => {
    if (!device) {
      setDeviceLocations([])
      return
    }
    try {
      const history = await saLocationApi.getUserLocations(device.user_id, 5)
      if (history.length > 0) {
        setDeviceLocations(history)
      } else {
        setDeviceLocations(device.last_location ? [device.last_location] : [])
      }
    } catch {
      setDeviceLocations(device.last_location ? [device.last_location] : [])
    }
  }, [])

  useEffect(() => {
    if (selectedUserId) {
      void saLocationApi
        .getUserLocations(selectedUserId, 5)
        .then((history) => setDeviceLocations(history))
        .catch(() => setDeviceLocations([]))
      return
    }
    if (selectedTargetId !== OPERATOR_SELF_ID) {
      void fetchSelectedDeviceLocations(selectedDevice)
    }
  }, [selectedTargetId, selectedUserId, selectedDevice, fetchSelectedDeviceLocations])

  const filteredDevices = useMemo(() => {
    const q = searchQuery.trim().toLowerCase()
    if (!q) return devices
    return devices.filter(
      (d) =>
        d.name.toLowerCase().includes(q) ||
        (d.user_email || '').toLowerCase().includes(q) ||
        (d.device_email || '').toLowerCase().includes(q) ||
        (d.pairing_code || '').toLowerCase().includes(q),
    )
  }, [devices, searchQuery])

  const activeRawLocations =
    selectedTargetId === OPERATOR_SELF_ID ? selfLocations : deviceLocations

  const validPoints = useMemo<MapPoint[]>(() => {
    const valid = activeRawLocations.filter(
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
      label: selectedDevice
        ? selectedDevice.name
        : selectedUserId
          ? initialUserEmailParam || 'Selected User'
          : 'SuperAdmin Operator',
    }))
  }, [activeRawLocations, selectedDevice, selectedUserId, initialUserEmailParam])

  const activeFix = useMemo(
    () => validPoints.find((p) => p.id === selectedFixId) ?? validPoints[0] ?? null,
    [validPoints, selectedFixId],
  )

  const selfValidCount = useMemo(
    () => selfLocations.filter((l) => l.latitude !== null && l.longitude !== null).length,
    [selfLocations],
  )

  useTabSync((event, meta) => {
    if (!meta.isRemote) return
    if (event.type === 'sa.location_captured') {
      if (!event.targetUserId) {
        setSelfLocations((prev) =>
          [event.location, ...prev.filter((l) => l.id !== event.location.id)].slice(0, 5),
        )
        if (selectedTargetId === OPERATOR_SELF_ID) {
          setSelectedFixId(event.location.id)
        }
      }
      return
    }
    if (event.type === 'sa.location_reconciled') {
      if (!event.targetUserId) {
        setSelfLocations((prev) =>
          prev.map((l) => (l.id === event.optimisticId ? event.location : l)),
        )
        setSelectedFixId((prev) => (prev === event.optimisticId ? event.location.id : prev))
      }
      return
    }
    if (event.type === 'sa.location_cleared') {
      if (!event.targetUserId) {
        setSelfLocations([])
        if (selectedTargetId === OPERATOR_SELF_ID) setSelectedFixId(null)
      } else if (
        selectedDevice?.user_id === event.targetUserId ||
        selectedUserId === event.targetUserId
      ) {
        setDeviceLocations([])
        setSelectedFixId(null)
      }
    }
  })

  const handleLocate = async () => {
    if (isLocating) return
    setIsLocating(true)
    try {
      if (selectedTargetId === OPERATOR_SELF_ID) {
        const pos = await geolocationService.getCurrentPosition()
        const optimisticId = `sa-opt-${Date.now()}`
        const optimisticLoc: LocationUpdate = {
          id: optimisticId,
          login_count: null,
          latitude: Number(pos.latitude.toFixed(7)),
          longitude: Number(pos.longitude.toFixed(7)),
          accuracy_meters: Number.isFinite(pos.accuracy) ? Number(pos.accuracy.toFixed(2)) : null,
          capture_status: 'CAPTURED',
          created_at: new Date().toISOString(),
        }
        const prevSelf = selfLocations

        // Broadcast across all SuperAdmin tabs FIRST before waiting on server
        setSelfLocations((prev) => [optimisticLoc, ...prev].slice(0, 5))
        setSelectedFixId(optimisticId)
        mapRef.current?.flyTo(pos.latitude, pos.longitude, 15)
        broadcastTabEvent({
          type: 'sa.location_captured',
          location: optimisticLoc,
          optimisticId,
        })
        setIsLocating(false)
        notify.success(
          'Operator GPS saved',
          `Saved ${pos.latitude.toFixed(5)}, ${pos.longitude.toFixed(5)}.`,
        )

        void (async () => {
          try {
            const consent = await userLocationApi.getConsent('SUPERADMIN')
            if (!consent.consented) {
              await userLocationApi.updateConsent(true, 'SUPERADMIN')
            }
            const saved = await userLocationApi.updateLocation(
              {
                latitude: pos.latitude,
                longitude: pos.longitude,
                accuracy_meters: pos.accuracy ?? null,
              },
              'SUPERADMIN',
            )
            setSelfLocations((prev) =>
              prev.map((l) => (l.id === optimisticId ? saved.location : l)),
            )
            setSelectedFixId((prev) => (prev === optimisticId ? saved.location.id : prev))
            broadcastTabEvent({
              type: 'sa.location_reconciled',
              optimisticId,
              location: saved.location,
            })
          } catch (err) {
            setSelfLocations(prevSelf)
            setSelectedFixId(prevSelf[0]?.id ?? null)
            notify.error(
              'Server location sync failed',
              err instanceof Error ? err.message : 'Unable to save live coordinates.',
            )
          }
        })()
        return
      } else if (selectedDevice) {
        await fetchSelectedDeviceLocations(selectedDevice)
        if (activeFix) {
          mapRef.current?.flyTo(activeFix.latitude, activeFix.longitude, 15)
          notify.success('Device coordinates synced', `Located ${selectedDevice.name}.`)
        } else {
          notify.info('Awaiting GPS', `${selectedDevice.name} has no consented GPS fix yet.`)
        }
      } else if (selectedUserId) {
        const history = await saLocationApi.getUserLocations(selectedUserId, 5)
        setDeviceLocations(history)
        const latest = history.find((l) => l.latitude !== null && l.longitude !== null)
        if (latest && latest.latitude !== null && latest.longitude !== null) {
          setSelectedFixId(latest.id)
          mapRef.current?.flyTo(latest.latitude, latest.longitude, 15)
          notify.success(
            'User coordinates synced',
            `Located ${initialUserEmailParam || 'selected user'}.`,
          )
        } else {
          notify.info(
            'Awaiting GPS',
            `${initialUserEmailParam || 'This user'} has no consented GPS fixes yet.`,
          )
        }
      }
    } catch (err) {
      notify.error(
        'Locate failed',
        err instanceof Error ? err.message : 'Unable to capture live coordinates.',
      )
    } finally {
      setIsLocating(false)
    }
  }

  const handleClearHistory = () => {
    if (isClearing) return
    const targetUserId = selectedDevice
      ? selectedDevice.user_id
      : selectedUserId || undefined
    const prevSelf = selfLocations
    const prevDev = deviceLocations
    const prevFix = selectedFixId
    const clearedCount = targetUserId ? prevDev.length : prevSelf.length

    // Broadcast clear to all SuperAdmin tabs immediately without waiting on server
    setSelectedFixId(null)
    if (targetUserId) {
      setDeviceLocations([])
    } else {
      setSelfLocations([])
    }
    broadcastTabEvent({
      type: 'sa.location_cleared',
      targetUserId,
      cleared: clearedCount,
    })
    notify.info(
      'Location history cleared',
      `Removed ${clearedCount} coordinate fix${clearedCount === 1 ? '' : 'es'}.`,
    )

    setIsClearing(true)
    void saLocationApi
      .clearLocations(targetUserId)
      .catch((err) => {
        setSelfLocations(prevSelf)
        setDeviceLocations(prevDev)
        setSelectedFixId(prevFix)
        notify.error(
          'Clear history failed',
          err instanceof Error ? err.message : 'Could not clear history.',
        )
      })
      .finally(() => {
        setIsClearing(false)
      })
  }

  return (
    <div className="w-full space-y-5">
      {/* Header */}
      <div>
        <p className="font-mono text-xs font-bold uppercase tracking-wider text-amber-600 dark:text-sovereign-gold">
          Global Map Locator
        </p>
        <h1 className="mt-0.5 font-bold tracking-tight text-slate-900 dark:text-white text-[clamp(1.75rem,2.4cqi+1rem,2.25rem)]">
          Locate Device
        </h1>
        <p className="mt-1 text-base text-slate-500 dark:text-slate-400">
          Inspect live GPS coordinates across every enrolled device, trace rolling 5-fix trails, and dispatch recovery actions.
        </p>
      </div>

      {/* Dismissible Amber Alert */}
      {showPermissionBanner ? (
        <div className="flex items-start justify-between gap-3 rounded-xl border border-amber-300/70 bg-amber-50/70 px-4 py-3 dark:border-amber-500/25 dark:bg-amber-500/10">
          <div className="flex items-start gap-2.5">
            <Info className="mt-0.5 h-4 w-4 shrink-0 text-amber-600 dark:text-sovereign-gold" />
            <div>
              <p className="text-sm font-semibold text-slate-900 dark:text-amber-200">
                Why Location Permission Is Requested
              </p>
              <p className="mt-0.5 text-sm text-slate-600 dark:text-amber-200/80">
                ZayroFinder requests your browser geolocation to center the live map on your real position first. If blocked, re-enable Location from the lock icon in your browser address bar.
              </p>
            </div>
          </div>
          <button
            type="button"
            aria-label="Dismiss permission banner"
            onClick={() => setShowPermissionBanner(false)}
            className="cursor-pointer rounded-md p-1 text-slate-400 hover:bg-amber-500/15 hover:text-slate-800 dark:hover:text-white"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      ) : null}

      {/* Main 2-Column Split */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-[32%_minmax(0,1fr)]">
        {/* Left Column */}
        <div className="min-w-0 space-y-4">
          {/* Search + Target List */}
          <section className="space-y-3 rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-800/90 dark:bg-[#0D131F]">
            <div className="relative">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
              <input
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search device, owner email, or code..."
                aria-label="Search device, owner email, or code"
                className="w-full rounded-lg border border-slate-200 bg-slate-50 py-2 pl-8 pr-3 text-sm text-slate-900 placeholder:text-slate-400 focus:border-sovereign-gold focus:outline-none dark:border-slate-800 dark:bg-[#070B12] dark:text-white"
              />
            </div>

            <div className="max-h-72 space-y-2 overflow-y-auto pr-0.5">
              <button
                type="button"
                onClick={() => {
                  setSelectedTargetId(OPERATOR_SELF_ID)
                  setSelectedFixId(null)
                }}
                className={[
                  'flex w-full cursor-pointer items-center justify-between gap-2 rounded-xl border p-2.5 text-left transition-all',
                  selectedTargetId === OPERATOR_SELF_ID
                    ? 'border-sovereign-gold bg-amber-500/10'
                    : 'border-slate-200 bg-white hover:bg-slate-50 dark:border-slate-800 dark:bg-[#090E17] dark:hover:bg-slate-800/50',
                ].join(' ')}
              >
                <div className="flex min-w-0 items-center gap-2.5">
                  <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-sovereign-gold text-slate-950">
                    <Navigation className="h-4 w-4" />
                  </span>
                  <div className="min-w-0">
                    <p className="truncate text-sm font-bold text-slate-900 dark:text-white">
                      My Operator Browser
                    </p>
                    <p className="font-mono text-xs text-slate-500 dark:text-slate-400">
                      {selfValidCount} / 5 saved fixes
                    </p>
                  </div>
                </div>
                <span className="rounded-full border border-sovereign-gold/40 bg-amber-500/15 px-2 py-0.5 font-mono text-xs font-bold uppercase text-amber-700 dark:text-sovereign-gold">
                  SELF
                </span>
              </button>

              {initialUserIdParam &&
                !devices.some((d) => String(d.user_id) === String(initialUserIdParam)) ? (
                <button
                  type="button"
                  onClick={() => {
                    setSelectedTargetId(`${ACCOUNT_TARGET_PREFIX}${initialUserIdParam}`)
                    setSelectedFixId(null)
                  }}
                  className={[
                    'flex w-full cursor-pointer items-center justify-between gap-2 rounded-xl border p-2.5 text-left transition-all',
                    selectedUserId === initialUserIdParam
                      ? 'border-sovereign-gold bg-amber-500/10'
                      : 'border-slate-200 bg-white hover:bg-slate-50 dark:border-slate-800 dark:bg-[#090E17] dark:hover:bg-slate-800/50',
                  ].join(' ')}
                >
                  <div className="flex min-w-0 items-center gap-2.5">
                    <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-sovereign-gold text-slate-950">
                      <LocateFixed className="h-4 w-4" />
                    </span>
                    <div className="min-w-0">
                      <p className="truncate text-sm font-bold text-slate-900 dark:text-white">
                        {initialUserEmailParam || `User #${initialUserIdParam}`}
                      </p>
                      <p className="font-mono text-xs text-slate-500 dark:text-slate-400">
                        Account GPS fixes
                      </p>
                    </div>
                  </div>
                  <span className="rounded-full border border-sovereign-gold/40 bg-amber-500/15 px-2 py-0.5 font-mono text-xs font-bold uppercase text-amber-700 dark:text-sovereign-gold">
                    USER
                  </span>
                </button>
              ) : null}

              {isLoading ? (
                <div className="h-14 animate-pulse rounded-xl bg-slate-100 dark:bg-slate-800/50" />
              ) : (
                filteredDevices.map((device) => {
                  const isSelected = selectedTargetId === device.id
                  const online = isDeviceOnline(device.last_seen, device.is_active)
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
                          ? 'border-sovereign-gold bg-amber-500/10'
                          : 'border-slate-200 bg-white hover:bg-slate-50 dark:border-slate-800 dark:bg-[#090E17] dark:hover:bg-slate-800/50',
                      ].join(' ')}
                    >
                      <div className="flex min-w-0 items-center gap-2.5">
                        <span
                          className={[
                            'flex h-8 w-8 shrink-0 items-center justify-center rounded-lg',
                            getDeviceColorClass(device.marker_color),
                          ].join(' ')}
                        >
                          <Icon className="h-4 w-4" />
                        </span>
                        <div className="min-w-0">
                          <p className="truncate text-sm font-bold text-slate-900 dark:text-white">
                            {device.name}
                          </p>
                          <p className="truncate text-xs text-slate-500 dark:text-slate-400">
                            {device.user_email || device.device_email || `User #${device.user_id}`}
                          </p>
                        </div>
                      </div>
                      <span
                        className={[
                          'rounded-full px-2 py-0.5 font-mono text-xs font-bold uppercase',
                          online
                            ? 'bg-emerald-100 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300'
                            : 'bg-slate-100 text-slate-500 dark:bg-slate-800 dark:text-slate-400',
                        ].join(' ')}
                      >
                        {online ? 'ONLINE' : 'OFFLINE'}
                      </span>
                    </button>
                  )
                })
              )}
            </div>
          </section>

          {/* Rolling 5-Fix History */}
          <section className="rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-800/90 dark:bg-[#0D131F]">
            <div className="mb-3 flex items-center justify-between">
              <h2 className="text-sm font-bold text-slate-900 dark:text-white">
                Rolling 5-Fix History
              </h2>
              <span className="font-mono text-xs font-bold text-amber-600 dark:text-sovereign-gold">
                {validPoints.length} / 5
              </span>
            </div>

            {showRollingNotice ? (
              <div className="mb-3 flex items-start justify-between gap-2 rounded-lg border border-slate-200 bg-slate-50 p-2.5 text-xs leading-relaxed text-slate-500 dark:border-slate-800 dark:bg-[#090E17] dark:text-slate-400">
                <p>
                  Rolling 5-Fix Storage: only the 5 most recent coordinates are retained automatically; saving a 6th fix rotates out the oldest.
                </p>
                <button
                  type="button"
                  aria-label="Dismiss rolling notice"
                  onClick={() => setShowRollingNotice(false)}
                  className="shrink-0 cursor-pointer p-0.5 text-slate-400 hover:text-slate-700 dark:hover:text-white"
                >
                  <X className="h-3 w-3" />
                </button>
              </div>
            ) : null}

            {validPoints.length === 0 ? (
              <p className="rounded-lg border border-dashed border-slate-200 p-4 text-center text-sm text-slate-500 dark:border-slate-800 dark:text-slate-400">
                No GPS fixes recorded for this target yet.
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
                          ? 'border-sovereign-gold bg-amber-500/10'
                          : 'border-slate-200 bg-white hover:bg-slate-50 dark:border-slate-800 dark:bg-[#090E17] dark:hover:bg-slate-800/50',
                      ].join(' ')}
                    >
                      <div className="flex min-w-0 items-center gap-2.5">
                        <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-sovereign-gold font-mono text-xs font-bold text-slate-950">
                          {pt.stepNumber}
                        </span>
                        <div className="min-w-0">
                          <p className="truncate font-mono text-sm font-bold text-slate-900 dark:text-white">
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
          </section>
        </div>

        {/* Right Column: Map Viewport */}
        <section className="flex h-full min-w-0 flex-col overflow-hidden rounded-xl border border-slate-200 bg-white dark:border-slate-800/90 dark:bg-[#0D131F]">
          <div className="flex flex-col gap-3 border-b border-slate-100 p-4 dark:border-slate-800 xl:flex-row xl:items-center xl:justify-between">
            <div className="flex items-center gap-3">
              <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-sovereign-gold text-slate-950">
                <Navigation className="h-4 w-4" />
              </span>
              <div className="min-w-0">
                <h2 className="truncate text-base font-bold text-slate-900 dark:text-white">
                  {selectedDevice
                    ? `${selectedDevice.name} — Live GPS`
                    : selectedUserId
                      ? `${initialUserEmailParam || 'Selected User'} — Live GPS`
                      : 'SuperAdmin Operator — Live GPS'}
                </h2>
                <p className="truncate font-mono text-sm text-slate-500 dark:text-slate-400">
                  {activeFix
                    ? `${activeFix.latitude.toFixed(5)}, ${activeFix.longitude.toFixed(5)}${activeFix.accuracy_meters ? ` · ±${Math.round(activeFix.accuracy_meters)}m` : ''}`
                    : 'No active GPS coordinates yet'}
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                disabled={isLocating}
                onClick={() => void handleLocate()}
                className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg bg-sovereign-gold px-3.5 py-2 text-sm font-bold text-slate-950 transition-colors hover:bg-[#fbbf24] disabled:opacity-60"
              >
                <LocateFixed className="h-3.5 w-3.5" />
                {isLocating ? 'Locating…' : 'Locate'}
              </button>

              <button
                type="button"
                onClick={() => mapRef.current?.recenter()}
                className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-800 dark:bg-[#090E17] dark:text-slate-200 dark:hover:bg-slate-800"
              >
                <Crosshair className="h-3.5 w-3.5" />
                Recenter
              </button>

              <div className="inline-flex overflow-hidden rounded-lg border border-slate-200 bg-white dark:border-slate-800 dark:bg-[#090E17]">
                <button
                  type="button"
                  aria-label="Zoom in"
                  onClick={() => mapRef.current?.zoomIn()}
                  className="cursor-pointer border-r border-slate-200 px-2.5 py-2 text-slate-700 hover:bg-slate-50 dark:border-slate-800 dark:text-slate-200 dark:hover:bg-slate-800"
                >
                  <Plus className="h-3.5 w-3.5" />
                </button>
                <button
                  type="button"
                  aria-label="Zoom out"
                  onClick={() => mapRef.current?.zoomOut()}
                  className="cursor-pointer px-2.5 py-2 text-slate-700 hover:bg-slate-50 dark:text-slate-200 dark:hover:bg-slate-800"
                >
                  <Minus className="h-3.5 w-3.5" />
                </button>
              </div>

              <button
                type="button"
                disabled={isClearing}
                onClick={() => void handleClearHistory()}
                className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-rose-300 bg-rose-50 px-3 py-2 text-sm font-semibold text-rose-600 hover:bg-rose-100 disabled:opacity-50 dark:border-rose-500/30 dark:bg-rose-950/30 dark:text-rose-300"
              >
                <Trash2 className="h-3.5 w-3.5" />
                {isClearing ? 'Clearing…' : 'Clear History'}
              </button>
            </div>
          </div>

          <div className="flex min-h-104 flex-1 flex-col">
            <InteractiveGoogleMap
              ref={mapRef}
              points={validPoints}
              selectedPointId={activeFix?.id}
              accentHex="#F59E0B"
              isDark={isDark}
              heightClassName="h-full min-h-[26rem] flex-1"
              emptyTitle="No GPS coordinates recorded for this target"
              emptySubtitle="Click Locate above the map to capture operator browser GPS or sync consented device coordinates."
              onSelectPoint={(ptId) => setSelectedFixId(ptId)}
            />
          </div>
        </section>
      </div>
    </div>
  )
}
