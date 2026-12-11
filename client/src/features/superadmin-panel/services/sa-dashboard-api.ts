// Dashboard data for SuperAdmin panel

import { httpClient } from '@/shared/services/http-client'
import { API_ENDPOINTS } from '@/shared/constants/api-urls'
import type { Device } from '@/shared/types/device.types'
import { normalizeDevice, type DevicePayload } from './sa-device-api'

export interface SuperAdminAuditRecord {
  id: string
  type: string
  action: string
  username_id: string | null
  username_role: string
  username_email: string | null
  username_full_name: string | null
  target_type: string
  target_id: string | null
  metadata: Record<string, unknown>
  ip_address: string | null
  timestamp: string
}

interface DashboardResponse {
  success: boolean
  data: {
    stats: {
      total_users: number
      active_users: number
      total_superadmins?: number
      phone_verified_users?: number
      phone_unverified_users?: number
      total_devices: number
      active_devices: number
      total_locations: number
      locations_today: number
      total_audit_events?: number
    }
    recent_activity: SuperAdminAuditRecord[]
  }
}

interface AuditLogsResponse {
  success: boolean
  data: {
    events: SuperAdminAuditRecord[]
    total: number
    page: number
    limit: number
    total_pages: number
  }
}

interface AuditLogsExportResponse {
  success: boolean
  data: {
    events: SuperAdminAuditRecord[]
    total: number
  }
}

function buildAuditFilterQuery(params?: {
  page?: number
  limit?: number
  action?: string
  status?: string
  q?: string
}): string {
  const search = new URLSearchParams()
  if (params?.page) search.set('page', String(params.page))
  if (params?.limit) search.set('limit', String(params.limit))
  if (params?.action && params.action !== 'all') search.set('action', params.action)
  if (params?.status && params.status !== 'all') search.set('status', params.status)
  if (params?.q?.trim()) search.set('q', params.q.trim())
  return search.toString() ? `?${search.toString()}` : ''
}

export interface SuperAdminDashboardSnapshot {
  stats: {
    totalUsers: number
    activeUsers: number
    totalSuperadmins: number
    phoneVerifiedUsers: number
    phoneUnverifiedUsers: number
    totalDevices: number
    activeDevices: number
    totalLocations: number
    locationsToday: number
    totalAuditEvents: number
  }
  recentActivity: SuperAdminAuditRecord[]
}

interface RefreshSnapshotResponse {
  success: boolean
  data: DashboardResponse['data'] & {
    devices: DevicePayload[]
  }
}

function mapSnapshotData(data: DashboardResponse['data']): SuperAdminDashboardSnapshot {
  const stats = data.stats
  return {
    stats: {
      totalUsers: stats.total_users,
      activeUsers: stats.active_users,
      totalSuperadmins: stats.total_superadmins ?? 0,
      phoneVerifiedUsers: stats.phone_verified_users ?? 0,
      phoneUnverifiedUsers: stats.phone_unverified_users ?? 0,
      totalDevices: stats.total_devices,
      activeDevices: stats.active_devices,
      totalLocations: stats.total_locations,
      locationsToday: stats.locations_today,
      totalAuditEvents: stats.total_audit_events ?? data.recent_activity.length,
    },
    recentActivity: data.recent_activity,
  }
}

async function getDashboard(signal?: AbortSignal) {
  return httpClient.request<DashboardResponse>(API_ENDPOINTS.saDashboard, { signal })
}

export const saDashboardApi = {
  async getSnapshot(signal?: AbortSignal): Promise<SuperAdminDashboardSnapshot> {
    const response = await getDashboard(signal)
    return mapSnapshotData(response.data)
  },

  async refreshSnapshot(signal?: AbortSignal): Promise<{
    snapshot: SuperAdminDashboardSnapshot
    devices: Device[]
  }> {
    const response = await httpClient.request<RefreshSnapshotResponse>(
      API_ENDPOINTS.saRefreshSnapshot,
      { signal },
    )
    return {
      snapshot: mapSnapshotData(response.data),
      devices: response.data.devices.map(normalizeDevice),
    }
  },

  async getStats(): Promise<{
    totalUsers: number
    activeUsers: number
    totalDevices: number
    activeDevices: number
    totalLocations: number
    locationsToday: number
    totalAuditEvents: number
  }> {
    const snapshot = await this.getSnapshot()
    return snapshot.stats
  },

  async getRecentActivity(): Promise<Array<{
    id: string
    type: string
    user: string
    timestamp: string
    details: string
  }>> {
    const snapshot = await this.getSnapshot()
    return snapshot.recentActivity.map((event) => ({
      id: event.id,
      type: event.type,
      user: event.username_email
        ? `${event.username_full_name || event.username_role} (${event.username_email})`
        : event.username_id
          ? `${event.username_role} #${event.username_id}`
          : 'System / Unauthenticated',
      timestamp: event.timestamp,
      details: event.target_type
        ? `${event.target_type} ${event.target_id ?? ''}`.trim()
        : event.type,
    }))
  },

  async getAuditLogs(params?: {
    page?: number
    limit?: number
    action?: string
    status?: string
    q?: string
    signal?: AbortSignal
  }): Promise<AuditLogsResponse['data']> {
    const suffix = buildAuditFilterQuery(params)
    const response = await httpClient.request<AuditLogsResponse>(
      `${API_ENDPOINTS.saAuditLogs}${suffix}`,
      { signal: params?.signal },
    )
    return response.data
  },

  async exportAllAuditLogs(params?: {
    action?: string
    status?: string
    q?: string
    signal?: AbortSignal
  }): Promise<AuditLogsExportResponse['data']> {
    const suffix = buildAuditFilterQuery(params)
    const response = await httpClient.request<AuditLogsExportResponse>(
      `${API_ENDPOINTS.saAuditLogsExport}${suffix}`,
      { signal: params?.signal },
    )
    return response.data
  },
}
