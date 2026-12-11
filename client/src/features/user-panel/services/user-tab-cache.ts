import type { Device } from '@/shared/types/device.types'
import type { LocationUpdate } from '@/shared/types/location.types'
import type { UserActivityEvent, UserDevice } from '@/shared/types'

export const USER_TAB_FRESH_TTL_MS = 30_000

export interface UserDashboardCacheEntry {
  devices: UserDevice[]
  recentLocations: LocationUpdate[]
  recentEvents: UserActivityEvent[]
  stats: {
    totalDevices: number
    activeDevices: number
    lastUpdate: string | null
  }
  updatedAt: number
}

export interface UserFinderCacheEntry {
  devices: Device[]
  locations: LocationUpdate[]
  events: UserActivityEvent[]
  consented: boolean
  adminDisabled: boolean
  updatedAt: number
}

export interface UserDevicesCacheEntry {
  devices: Device[]
  updatedAt: number
}

let sessionEpoch = 0
let dashboardCache: UserDashboardCacheEntry | null = null
let finderCache: UserFinderCacheEntry | null = null
let devicesCache: UserDevicesCacheEntry | null = null

let dashboardInFlight: Promise<Omit<UserDashboardCacheEntry, 'updatedAt'>> | null = null
let finderInFlight: Promise<Omit<UserFinderCacheEntry, 'updatedAt'>> | null = null
let devicesInFlight: Promise<Device[]> | null = null

function runSingleFlight<T>(
  existing: Promise<T> | null,
  assign: (next: Promise<T> | null) => void,
  fetcher: () => Promise<T>,
  force = false,
): Promise<T> {
  if (!force && existing) {
    return existing
  }
  const activeEpoch = sessionEpoch
  const promise = fetcher().finally(() => {
    if (activeEpoch === sessionEpoch) {
      assign(null)
    }
  })
  assign(promise)
  return promise
}

export function isUserCacheFresh(updatedAt?: number | null, ttlMs = USER_TAB_FRESH_TTL_MS): boolean {
  if (!updatedAt) return false
  return Date.now() - updatedAt < ttlMs
}

export const userTabCache = {
  getDashboard(): UserDashboardCacheEntry | null {
    return dashboardCache
  },
  fetchDashboard(
    force: boolean,
    fetcher: () => Promise<Omit<UserDashboardCacheEntry, 'updatedAt'>>,
  ): Promise<Omit<UserDashboardCacheEntry, 'updatedAt'>> {
    const activeEpoch = sessionEpoch
    return runSingleFlight(
      dashboardInFlight,
      (next) => {
        dashboardInFlight = next
      },
      async () => {
        const result = await fetcher()
        if (activeEpoch === sessionEpoch) {
          dashboardCache = { ...result, updatedAt: Date.now() }
        }
        return result
      },
      force,
    )
  },

  getFinder(): UserFinderCacheEntry | null {
    return finderCache
  },
  setFinder(entry: Omit<UserFinderCacheEntry, 'updatedAt'>): void {
    finderCache = { ...entry, updatedAt: Date.now() }
  },
  fetchFinder(
    force: boolean,
    fetcher: () => Promise<Omit<UserFinderCacheEntry, 'updatedAt'>>,
  ): Promise<Omit<UserFinderCacheEntry, 'updatedAt'>> {
    const activeEpoch = sessionEpoch
    return runSingleFlight(
      finderInFlight,
      (next) => {
        finderInFlight = next
      },
      async () => {
        const result = await fetcher()
        if (activeEpoch === sessionEpoch) {
          finderCache = { ...result, updatedAt: Date.now() }
        }
        return result
      },
      force,
    )
  },

  getDevices(): UserDevicesCacheEntry | null {
    return devicesCache
  },
  fetchDevices(force: boolean, fetcher: () => Promise<Device[]>): Promise<Device[]> {
    const activeEpoch = sessionEpoch
    return runSingleFlight(
      devicesInFlight,
      (next) => {
        devicesInFlight = next
      },
      async () => {
        const devices = await fetcher()
        if (activeEpoch === sessionEpoch) {
          devicesCache = { devices, updatedAt: Date.now() }
        }
        return devices
      },
      force,
    )
  },

  invalidateData(): void {
    dashboardCache = null
    finderCache = null
    devicesCache = null
  },

  clear(): void {
    sessionEpoch += 1
    dashboardCache = null
    finderCache = null
    devicesCache = null
    dashboardInFlight = null
    finderInFlight = null
    devicesInFlight = null
  },
}
