// Location management for SuperAdmin panel

import { httpClient } from '@/shared/services/http-client'
import { API_ENDPOINTS } from '@/shared/constants/api-urls'
import type { LocationUpdate } from '@/shared/types/location.types'

type LocationPayload = Omit<
  LocationUpdate,
  'latitude' | 'longitude' | 'accuracy_meters'
> & {
  latitude: string | number | null
  longitude: string | number | null
  accuracy_meters: string | number | null
}

function toOptionalNumber(value: string | number | null, field: string): number | null {
  if (value === null) return null
  const parsed = Number(value)
  if (!Number.isFinite(parsed)) {
    throw new Error(`The server returned an invalid ${field}.`)
  }
  return parsed
}

function normalizeLocation(location: LocationPayload): LocationUpdate {
  return {
    ...location,
    id: String(location.id),
    latitude: toOptionalNumber(location.latitude, 'latitude'),
    longitude: toOptionalNumber(location.longitude, 'longitude'),
    accuracy_meters: toOptionalNumber(location.accuracy_meters, 'accuracy'),
  }
}

export interface SuperAdminLocationUser {
  user_id: string
  full_name: string
  username: string
  role: 'USER' | 'SUPERADMIN'
  location_consent: boolean
  admin_disabled: boolean
  locations: LocationUpdate[]
}

export const saLocationApi = {
  async getAllLocations(params?: { page?: number; limit?: number }): Promise<{
    locations: LocationUpdate[]
    users: SuperAdminLocationUser[]
    total: number
  }> {
    const query = new URLSearchParams()
    if (params?.page) query.set('page', String(params.page))
    if (params?.limit) query.set('limit', String(params.limit))
    const suffix = query.size ? `?${query.toString()}` : ''
    const response = await httpClient.request<{
      success: boolean
      data: {
        locations: Array<LocationPayload & { user_id: string; user_name: string; user_role: string }>
        users: SuperAdminLocationUser[]
        total: number
      }
    }>(`${API_ENDPOINTS.saLocations}${suffix}`)
    return {
      ...response.data,
      locations: response.data.locations.map(normalizeLocation),
      users: response.data.users.map((user) => ({
        ...user,
        locations: user.locations.map(normalizeLocation),
      })),
    }
  },

  async getUserLocations(userId: string, limit = 5): Promise<LocationUpdate[]> {
    const query = new URLSearchParams({
      user_id: userId,
      limit: '1',
    })
    const response = await httpClient.request<{
      success: boolean
      data: {
        users: Array<Omit<SuperAdminLocationUser, 'locations'> & { locations: LocationPayload[] }>
      }
    }>(`${API_ENDPOINTS.saLocations}?${query.toString()}`)
    return response.data.users[0]?.locations.slice(0, limit).map(normalizeLocation) ?? []
  },

  async setUserLocationPolicy(
    userId: string,
    adminDisabled: boolean,
    reason: string,
  ): Promise<{ sharing_enabled: boolean }> {
    await httpClient.getCsrfToken()
    const response = await httpClient.request<{
      success: boolean
      data: { sharing_enabled: boolean }
    }>(API_ENDPOINTS.saLocationOverride(userId), {
      method: 'PATCH',
      body: JSON.stringify({ admin_disabled: adminDisabled, reason }),
    })
    return response.data
  },

  async clearLocations(userId?: string): Promise<{ cleared: number }> {
    await httpClient.getCsrfToken()
    const suffix = userId ? `?user_id=${encodeURIComponent(userId)}` : ''
    const response = await httpClient.request<{
      success: boolean
      data: { cleared: number }
    }>(`${API_ENDPOINTS.saLocations}${suffix}`, {
      method: 'DELETE',
    })
    return response.data
  },
}