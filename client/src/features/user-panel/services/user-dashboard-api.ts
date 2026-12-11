// Dashboard data fetching for user panel

import { httpClient } from '@/shared/services/http-client'
import { API_ENDPOINTS } from '@/shared/constants/api-urls'
import type { UserDevice, UserActivityEvent, LocationUpdate } from '@/shared/types'

interface DashboardResponse {
  success: boolean
  data: {
    devices: Array<{
      id: string | number
      name: string
      user_id: string | number
      device_email?: string
      device_type?: UserDevice['device_type']
      marker_color?: UserDevice['marker_color']
      pairing_code?: string
      saved_fixes_count?: number
      is_active: boolean
      last_location: {
        id: string | number
        login_count: number | null
        latitude: string | number | null
        longitude: string | number | null
        accuracy_meters: string | number | null
        capture_status: LocationUpdate['capture_status']
        created_at: string
      } | null
      last_seen: string | null
    }>
    recent_locations: Array<{
      id: string | number
      login_count: number | null
      latitude: string | number | null
      longitude: string | number | null
      accuracy_meters: string | number | null
      capture_status: LocationUpdate['capture_status']
      created_at: string
    }>
    stats: {
      total_devices: number
      active_devices: number
      last_update: string | null
    }
    recent_events?: UserActivityEvent[]
  }
}

export const userDashboardApi = {
  async getDashboard(): Promise<{
    devices: UserDevice[]
    recentLocations: LocationUpdate[]
    recentEvents: UserActivityEvent[]
    stats: {
      totalDevices: number
      activeDevices: number
      lastUpdate: string | null
    }
  }> {
    const response = await httpClient.request<DashboardResponse>(
      API_ENDPOINTS.dashboard,
    )
    return {
      devices: response.data.devices.map((device) => ({
        id: String(device.id),
        name: device.name,
        device_email: device.device_email,
        device_type: device.device_type,
        marker_color: device.marker_color,
        pairing_code: device.pairing_code,
        saved_fixes_count: device.saved_fixes_count ?? 0,
        is_registered: device.is_active,
        last_seen: device.last_seen,
        location: device.last_location
          ? {
              id: String(device.last_location.id),
              login_count: device.last_location.login_count,
              latitude:
                device.last_location.latitude === null
                  ? null
                  : Number(device.last_location.latitude),
              longitude:
                device.last_location.longitude === null
                  ? null
                  : Number(device.last_location.longitude),
              accuracy_meters:
                device.last_location.accuracy_meters === null
                  ? null
                  : Number(device.last_location.accuracy_meters),
              capture_status: device.last_location.capture_status,
              created_at: device.last_location.created_at,
            }
          : null,
      })),
      recentLocations: response.data.recent_locations.map((location) => ({
        id: String(location.id),
        login_count: location.login_count,
        latitude: location.latitude === null ? null : Number(location.latitude),
        longitude: location.longitude === null ? null : Number(location.longitude),
        accuracy_meters:
          location.accuracy_meters === null
            ? null
            : Number(location.accuracy_meters),
        capture_status: location.capture_status,
        created_at: location.created_at,
      })),
      recentEvents: response.data.recent_events ?? [],
      stats: {
        totalDevices: response.data.stats.total_devices,
        activeDevices: response.data.stats.active_devices,
        lastUpdate: response.data.stats.last_update,
      },
    }
  },

  async getDevices(): Promise<UserDevice[]> {
    return (await this.getDashboard()).devices
  },

  async getRecentLocations(limit = 5): Promise<LocationUpdate[]> {
    return (await this.getDashboard()).recentLocations.slice(0, limit)
  },
}
