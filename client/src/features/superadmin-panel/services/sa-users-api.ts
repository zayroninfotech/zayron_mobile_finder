// User management for SuperAdmin panel

import { httpClient } from '@/shared/services/http-client'
import { API_ENDPOINTS } from '@/shared/constants/api-urls'
import type { User } from '@/shared/types/auth.types'

export interface SuperAdminDirectoryUser extends User {
  device_count?: number
  password_reset_cooldown_until?: string | null
  password_reset_cooldown_seconds?: number
  _cooldownSyncedPerfMs?: number
}

function serverRemainingSeconds(
  cooldownSeconds?: number,
  cooldownUntil?: string | null,
  serverTime?: string,
): number {
  if (typeof cooldownSeconds === 'number' && cooldownSeconds > 0) {
    return Math.ceil(cooldownSeconds)
  }
  if (cooldownUntil && serverTime) {
    const deltaMs = Date.parse(cooldownUntil) - Date.parse(serverTime)
    if (Number.isFinite(deltaMs) && deltaMs > 0) {
      return Math.ceil(deltaMs / 1000)
    }
  }
  return 0
}

export const saUsersApi = {
  async getUsers(params?: {
    page?: number
    limit?: number
    search?: string
    role?: string
    status?: string
    signal?: AbortSignal
  }): Promise<{
    users: SuperAdminDirectoryUser[]
    total: number
    page: number
    totalPages: number
  }> {
    const query = new URLSearchParams()
    if (params?.page) query.set('page', String(params.page))
    if (params?.limit) query.set('limit', String(params.limit))
    if (params?.search) query.set('search', params.search)
    if (params?.role && params.role !== 'all') query.set('role', params.role)
    if (params?.status && params.status !== 'all') query.set('status', params.status)
    const suffix = query.size ? `?${query.toString()}` : ''
    const response = await httpClient.request<{
      success: boolean
      data: {
        users: SuperAdminDirectoryUser[]
        total: number
        page: number
        total_pages: number
        server_time?: string
      }
    }>(`${API_ENDPOINTS.saUsers}${suffix}`, { signal: params?.signal })
    const syncedAtPerfMs = typeof performance !== 'undefined' ? performance.now() : 0
    const serverTime = response.data.server_time
    return {
      users: response.data.users.map((u) => ({
        ...u,
        password_reset_cooldown_seconds: serverRemainingSeconds(
          u.password_reset_cooldown_seconds,
          u.password_reset_cooldown_until,
          serverTime,
        ),
        _cooldownSyncedPerfMs: syncedAtPerfMs,
      })),
      total: response.data.total,
      page: response.data.page,
      totalPages: response.data.total_pages,
    }
  },

  async getUser(userId: string): Promise<SuperAdminDirectoryUser | null> {
    const response = await httpClient.request<{
      success: boolean
      data: { user: SuperAdminDirectoryUser }
    }>(API_ENDPOINTS.saUser(userId))
    return response.data.user
  },

  async setUserActive(userId: string, isActive: boolean): Promise<SuperAdminDirectoryUser> {
    await httpClient.getCsrfToken()
    const response = await httpClient.request<{
      success: boolean
      data: { user: SuperAdminDirectoryUser }
    }>(API_ENDPOINTS.saUser(userId), {
      method: 'PATCH',
      body: JSON.stringify({ is_active: isActive }),
    })
    return response.data.user
  },

  async requestPasswordReset(userId: string): Promise<{
    cooldownSeconds: number
    cooldownUntil: string | null
    syncedAtPerfMs: number
  }> {
    await httpClient.getCsrfToken()
    const response = await httpClient.request<{
      success: boolean
      data?: {
        reset_email_sent?: boolean
        server_time?: string
        cooldown_until?: string
        cooldown_seconds?: number
      }
    }>(API_ENDPOINTS.saUserPasswordReset(userId), {
      method: 'POST',
      body: JSON.stringify({}),
    })
    const syncedAtPerfMs = typeof performance !== 'undefined' ? performance.now() : 0
    const cooldownSeconds =
      serverRemainingSeconds(
        response.data?.cooldown_seconds,
        response.data?.cooldown_until,
        response.data?.server_time,
      ) || 600
    return {
      cooldownSeconds,
      cooldownUntil: response.data?.cooldown_until ?? null,
      syncedAtPerfMs,
    }
  },
}
