import { useState, useEffect, useCallback } from 'react'
import { useTabSync } from '@/shared/services/tab-sync-channel'
import { userDashboardApi } from '../services/user-dashboard-api'
import { isUserCacheFresh, userTabCache } from '../services/user-tab-cache'
import type { UserDevice, UserActivityEvent, LocationUpdate } from '@/shared/types'

export interface UseUserDashboardReturn {
  devices: UserDevice[]
  recentLocations: LocationUpdate[]
  recentEvents: UserActivityEvent[]
  stats: {
    totalDevices: number
    activeDevices: number
    lastUpdate: string | null
  }
  isLoading: boolean
  error: Error | null
  refetch: () => Promise<void>
}

export function useUserDashboard(): UseUserDashboardReturn {
  const initialCache = userTabCache.getDashboard()
  const [devices, setDevices] = useState<UserDevice[]>(initialCache?.devices ?? [])
  const [recentLocations, setRecentLocations] = useState<LocationUpdate[]>(
    initialCache?.recentLocations ?? [],
  )
  const [recentEvents, setRecentEvents] = useState<UserActivityEvent[]>(
    initialCache?.recentEvents ?? [],
  )
  const [stats, setStats] = useState(
    initialCache?.stats ?? {
      totalDevices: 0,
      activeDevices: 0,
      lastUpdate: null as string | null,
    },
  )
  const [isLoading, setIsLoading] = useState(!initialCache)
  const [error, setError] = useState<Error | null>(null)

  const fetchDashboard = useCallback(async (force = true, isCancelled?: () => boolean) => {
    const cached = userTabCache.getDashboard()
    if (!force && isUserCacheFresh(cached?.updatedAt)) {
      if (!isCancelled?.()) setIsLoading(false)
      return
    }
    try {
      if (!cached) setIsLoading(true)
      setError(null)
      const data = await userTabCache.fetchDashboard(force, () => userDashboardApi.getDashboard())
      if (isCancelled?.()) return
      setDevices(data.devices)
      setRecentLocations(data.recentLocations)
      setRecentEvents(data.recentEvents)
      setStats(data.stats)
    } catch (err) {
      if (!isCancelled?.() && !cached) setError(err as Error)
    } finally {
      if (!isCancelled?.()) setIsLoading(false)
    }
  }, [])

  useEffect(() => {
    let cancelled = false
    const cached = userTabCache.getDashboard()
    if (isUserCacheFresh(cached?.updatedAt)) {
      setIsLoading(false)
      return () => {
        cancelled = true
      }
    }
    const timer = setTimeout(() => {
      if (!cancelled) void fetchDashboard(false, () => cancelled)
    }, 120)
    return () => {
      cancelled = true
      clearTimeout(timer)
    }
  }, [fetchDashboard])

  useTabSync((event, meta) => {
    if (!meta.isRemote) return
    if (event.type === 'user.device_enrolled') {
      setDevices((prev) => {
        if (prev.some((d) => d.id === event.device.id)) return prev
        return [event.device, ...prev]
      })
      setStats((prev) => ({
        ...prev,
        totalDevices: prev.totalDevices + 1,
      }))
      return
    }
    if (event.type === 'user.location_captured') {
      setRecentLocations((prev) => [event.location, ...prev].slice(0, 5))
      setStats((prev) => ({ ...prev, lastUpdate: event.location.created_at }))
      return
    }
    if (event.type === 'user.location_cleared') {
      setRecentLocations([])
      setStats((prev) => ({ ...prev, lastUpdate: null }))
    }
  })

  return {
    devices,
    recentLocations,
    recentEvents,
    stats,
    isLoading,
    error,
    refetch: fetchDashboard,
  }
}
