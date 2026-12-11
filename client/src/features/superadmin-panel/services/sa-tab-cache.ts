import type { Device } from '@/shared/types/device.types'
import type { LocationUpdate } from '@/shared/types/location.types'
import type {
  SuperAdminAuditRecord,
  SuperAdminDashboardSnapshot,
} from './sa-dashboard-api'
import type { SuperAdminDirectoryUser } from './sa-users-api'

export const SA_TAB_FRESH_TTL_MS = 30_000

interface DashboardCacheEntry {
  snapshot: SuperAdminDashboardSnapshot
  devices: Device[]
  updatedAt: number
}

interface LocateCacheEntry {
  devices: Device[]
  selfLocations: LocationUpdate[]
  updatedAt: number
}

interface UsersCacheEntry {
  users: SuperAdminDirectoryUser[]
  updatedAt: number
}

interface AuditCacheEntry {
  events: SuperAdminAuditRecord[]
  total: number
  totalPages: number
  updatedAt: number
}

let dashboardCache: DashboardCacheEntry | null = null
let locateCache: LocateCacheEntry | null = null
const usersCache = new Map<string, UsersCacheEntry>()
const auditCache = new Map<string, AuditCacheEntry>()

let sessionEpoch = 0
let dashboardInFlight: Promise<{ snapshot: SuperAdminDashboardSnapshot; devices: Device[] }> | null = null
let locateInFlight: Promise<{ devices: Device[]; selfLocations: LocationUpdate[] }> | null = null
const usersInFlight = new Map<string, Promise<SuperAdminDirectoryUser[]>>()
const auditInFlight = new Map<
  string,
  Promise<{ events: SuperAdminAuditRecord[]; total: number; totalPages: number }>
>()

function runSingleFlight<T>(
  existing: Promise<T> | null | undefined,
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

export function isAbortError(err: unknown): boolean {
  return err instanceof DOMException && err.name === 'AbortError'
}

export function isCacheFresh(updatedAt?: number | null, ttlMs = SA_TAB_FRESH_TTL_MS): boolean {
  if (!updatedAt) return false
  return Date.now() - updatedAt < ttlMs
}

export const saTabCache = {
  getSessionEpoch(): number {
    return sessionEpoch
  },

  getDashboard(): DashboardCacheEntry | null {
    return dashboardCache
  },
  setDashboard(snapshot: SuperAdminDashboardSnapshot, devices: Device[]): void {
    dashboardCache = { snapshot, devices, updatedAt: Date.now() }
  },
  fetchDashboard(
    force: boolean,
    fetcher: () => Promise<{ snapshot: SuperAdminDashboardSnapshot; devices: Device[] }>,
  ): Promise<{ snapshot: SuperAdminDashboardSnapshot; devices: Device[] }> {
    const activeEpoch = sessionEpoch
    return runSingleFlight(
      dashboardInFlight,
      (next) => {
        dashboardInFlight = next
      },
      async () => {
        const result = await fetcher()
        if (activeEpoch === sessionEpoch) {
          dashboardCache = {
            snapshot: result.snapshot,
            devices: result.devices,
            updatedAt: Date.now(),
          }
        }
        return result
      },
      force,
    )
  },
  patchDashboardUserActive(userId: string, isActive: boolean): void {
    if (!dashboardCache) return
    const nextActive = Math.max(
      0,
      dashboardCache.snapshot.stats.activeUsers + (isActive ? 1 : -1),
    )
    dashboardCache = {
      ...dashboardCache,
      snapshot: {
        ...dashboardCache.snapshot,
        stats: {
          ...dashboardCache.snapshot.stats,
          activeUsers: nextActive,
        },
      },
    }
  },

  getLocate(): LocateCacheEntry | null {
    return locateCache
  },
  setLocate(devices: Device[], selfLocations: LocationUpdate[]): void {
    locateCache = { devices, selfLocations, updatedAt: Date.now() }
  },
  fetchLocate(
    fetcher: () => Promise<{ devices: Device[]; selfLocations: LocationUpdate[] }>,
  ): Promise<{ devices: Device[]; selfLocations: LocationUpdate[] }> {
    const activeEpoch = sessionEpoch
    return runSingleFlight(
      locateInFlight,
      (next) => {
        locateInFlight = next
      },
      async () => {
        const result = await fetcher()
        if (activeEpoch === sessionEpoch) {
          locateCache = {
            devices: result.devices,
            selfLocations: result.selfLocations,
            updatedAt: Date.now(),
          }
        }
        return result
      },
    )
  },
  patchLocateSelfLocations(selfLocations: LocationUpdate[]): void {
    if (!locateCache) return
    locateCache = {
      ...locateCache,
      selfLocations,
      updatedAt: Date.now(),
    }
  },

  getUsers(key: string): UsersCacheEntry | null {
    return usersCache.get(key) ?? null
  },
  setUsers(key: string, users: SuperAdminDirectoryUser[]): void {
    usersCache.set(key, { users, updatedAt: Date.now() })
  },
  fetchUsers(
    key: string,
    fetcher: () => Promise<SuperAdminDirectoryUser[]>,
  ): Promise<SuperAdminDirectoryUser[]> {
    const activeEpoch = sessionEpoch
    return runSingleFlight(
      usersInFlight.get(key),
      (next) => {
        if (next) usersInFlight.set(key, next)
        else usersInFlight.delete(key)
      },
      async () => {
        const users = await fetcher()
        if (activeEpoch === sessionEpoch) {
          usersCache.set(key, { users, updatedAt: Date.now() })
        }
        return users
      },
    )
  },
  patchUserActive(userId: string, isActive: boolean): void {
    usersCache.forEach((entry, key) => {
      usersCache.set(key, {
        ...entry,
        users: entry.users.map((u) =>
          u.id === userId ? { ...u, is_active: isActive } : u,
        ),
      })
    })
  },
  patchUserResetCooldown(
    userId: string,
    cooldownSeconds: number,
    syncedAtPerfMs: number,
    cooldownUntil?: string | null,
  ): void {
    usersCache.forEach((entry, key) => {
      usersCache.set(key, {
        ...entry,
        users: entry.users.map((u) =>
          u.id === userId
            ? {
                ...u,
                password_reset_cooldown_seconds: cooldownSeconds,
                password_reset_cooldown_until: cooldownUntil ?? u.password_reset_cooldown_until,
                _cooldownSyncedPerfMs: syncedAtPerfMs,
              }
            : u,
        ),
      })
    })
  },

  getAudit(key: string): AuditCacheEntry | null {
    return auditCache.get(key) ?? null
  },
  setAudit(key: string, data: { events: SuperAdminAuditRecord[]; total: number; totalPages: number }): void {
    auditCache.set(key, { ...data, updatedAt: Date.now() })
  },
  fetchAudit(
    key: string,
    fetcher: () => Promise<{ events: SuperAdminAuditRecord[]; total: number; totalPages: number }>,
  ): Promise<{ events: SuperAdminAuditRecord[]; total: number; totalPages: number }> {
    const activeEpoch = sessionEpoch
    return runSingleFlight(
      auditInFlight.get(key),
      (next) => {
        if (next) auditInFlight.set(key, next)
        else auditInFlight.delete(key)
      },
      async () => {
        const data = await fetcher()
        if (activeEpoch === sessionEpoch) {
          auditCache.set(key, { ...data, updatedAt: Date.now() })
        }
        return data
      },
    )
  },

  clear(): void {
    sessionEpoch += 1
    dashboardCache = null
    locateCache = null
    dashboardInFlight = null
    locateInFlight = null
    usersCache.clear()
    auditCache.clear()
    usersInFlight.clear()
    auditInFlight.clear()
  },
}
