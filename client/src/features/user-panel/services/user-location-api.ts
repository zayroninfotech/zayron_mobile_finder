// Location sharing API for the user panel

import { API_ENDPOINTS } from '@/shared/constants/api-urls'
import { httpClient } from '@/shared/services/http-client'
import type {
  LocationConsent,
  LocationHistoryResponse,
  LocationPermissionMode,
  LocationPermissionState,
  LocationUpdate,
  LocationUpdateRequest,
  LocationUpdateResponse,
  LoginLocationCaptureStatus,
  LoginLocationState,
} from '@/shared/types/location.types'

interface ApiEnvelope<T> {
  success: boolean
  data: T
}

interface LocationUpdatePayload {
  id: number | string
  login_count: number | null
  latitude: string | number | null
  longitude: string | number | null
  accuracy_meters: string | number | null
  capture_status: LocationUpdate['capture_status']
  created_at: string
  user_id?: string
  user_name?: string
}

interface LocationHistoryPayload {
  consented: boolean
  location_consent_updated_at: string | null
  sharing_enabled?: boolean
  admin_disabled?: boolean
  should_prompt_location?: boolean
  location_permission?: LocationPermissionState
  locations: LocationUpdatePayload[]
  events?: LocationHistoryResponse['events']
  current_login?: LocationUpdatePayload | null
}

function toFiniteNumber(value: string | number, field: string): number {
  const parsed = Number(value)
  if (!Number.isFinite(parsed)) {
    throw new Error(`The server returned an invalid ${field}.`)
  }
  return parsed
}

function normalizeOptionalNumber(
  value: string | number | null,
  field: string,
): number | null {
  return value === null ? null : toFiniteNumber(value, field)
}

function normalizeLocation(location: LocationUpdatePayload): LocationUpdate {
  return {
    id: String(location.id),
    login_count: location.login_count,
    latitude: normalizeOptionalNumber(location.latitude, 'latitude'),
    longitude: normalizeOptionalNumber(location.longitude, 'longitude'),
    accuracy_meters: normalizeOptionalNumber(location.accuracy_meters, 'accuracy'),
    capture_status: location.capture_status,
    created_at: location.created_at,
    user_id: location.user_id,
    user_name: location.user_name,
  }
}

async function getLocationData(role: 'USER' | 'SUPERADMIN' = 'USER'): Promise<LocationHistoryPayload> {
  const query = new URLSearchParams({ role })
  const response = await httpClient.request<ApiEnvelope<LocationHistoryPayload>>(
    `${API_ENDPOINTS.locations}?${query.toString()}`,
  )
  return response.data
}

export const userLocationApi = {
  async getConsent(role: 'USER' | 'SUPERADMIN' = 'USER'): Promise<LocationConsent> {
    const data = await getLocationData(role)
    return {
      consented: data.consented,
      location_consent_updated_at: data.location_consent_updated_at,
      sharing_enabled: data.sharing_enabled,
      admin_disabled: data.admin_disabled,
      should_prompt_location: data.should_prompt_location,
      location_permission: data.location_permission,
    }
  },

  async updateConsent(
    consented: boolean,
    role: 'USER' | 'SUPERADMIN' = 'USER',
  ): Promise<LocationConsent> {
    await httpClient.getCsrfToken()
    const response = await httpClient.request<ApiEnvelope<LocationConsent>>(
      API_ENDPOINTS.locationConsent,
      {
        method: 'POST',
        body: JSON.stringify({ consented, role }),
      },
    )
    return response.data
  },

  async updatePermissionMode(payload: {
    role?: 'USER' | 'SUPERADMIN'
    permission_mode: LocationPermissionMode
    browser_disabled?: boolean
  }): Promise<LocationConsent> {
    await httpClient.getCsrfToken()
    const response = await httpClient.request<ApiEnvelope<LocationConsent>>(
      API_ENDPOINTS.locationConsent,
      {
        method: 'POST',
        body: JSON.stringify({
          role: payload.role ?? 'USER',
          permission_mode: payload.permission_mode,
          browser_disabled: Boolean(payload.browser_disabled),
          consented: payload.permission_mode !== 'browser_disabled',
        }),
      },
    )
    return response.data
  },

  async getLoginLocationState(
    role: 'USER' | 'SUPERADMIN',
  ): Promise<LoginLocationState> {
    const query = new URLSearchParams({ role })
    const response = await httpClient.request<ApiEnvelope<LocationHistoryPayload>>(
      `${API_ENDPOINTS.loginLocationCapture}?${query.toString()}`,
    )
    return {
      consented: response.data.consented,
      location_consent_updated_at: response.data.location_consent_updated_at,
      sharing_enabled: response.data.sharing_enabled,
      admin_disabled: response.data.admin_disabled,
      should_prompt_location: response.data.should_prompt_location,
      location_permission: response.data.location_permission,
      current_login: response.data.current_login
        ? normalizeLocation(response.data.current_login)
        : null,
    }
  },

  async captureLoginLocation(
    payload: {
      role: 'USER' | 'SUPERADMIN'
      consented: boolean
      capture_status: LoginLocationCaptureStatus
      latitude?: number | null
      longitude?: number | null
      accuracy_meters?: number | null
      permission_mode?: LocationPermissionMode
      browser_disabled?: boolean
    },
  ): Promise<LoginLocationState> {
    await httpClient.getCsrfToken()
    const response = await httpClient.request<ApiEnvelope<LocationHistoryPayload>>(
      API_ENDPOINTS.loginLocationCapture,
      {
        method: 'POST',
        body: JSON.stringify(payload),
      },
    )
    return {
      consented: response.data.consented,
      location_consent_updated_at: response.data.location_consent_updated_at,
      sharing_enabled: response.data.sharing_enabled,
      admin_disabled: response.data.admin_disabled,
      should_prompt_location: response.data.should_prompt_location,
      location_permission: response.data.location_permission,
      current_login: response.data.current_login
        ? normalizeLocation(response.data.current_login)
        : null,
    }
  },

  async getHistory(role: 'USER' | 'SUPERADMIN' = 'USER'): Promise<LocationHistoryResponse> {
    const data = await getLocationData(role)
    return {
      consented: data.consented,
      locations: data.locations.map(normalizeLocation),
      events: data.events ?? [],
    }
  },

  async clearHistory(role: 'USER' | 'SUPERADMIN' = 'USER'): Promise<{ cleared: number }> {
    await httpClient.getCsrfToken()
    const query = new URLSearchParams({ role })
    const response = await httpClient.request<ApiEnvelope<{ cleared: number }>>(
      `${API_ENDPOINTS.locations}?${query.toString()}`,
      { method: 'DELETE' },
    )
    return response.data
  },

  async updateLocation(
    data: LocationUpdateRequest,
    role: 'USER' | 'SUPERADMIN' = 'USER',
  ): Promise<LocationUpdateResponse> {
    await httpClient.getCsrfToken()
    const response = await httpClient.request<
      ApiEnvelope<{
        location: LocationUpdatePayload
        retained_location_count: number
      }>
    >(API_ENDPOINTS.locations, {
      method: 'POST',
      body: JSON.stringify({ ...data, role }),
    })
    return {
      location: normalizeLocation(response.data.location),
      retained_location_count: response.data.retained_location_count,
    }
  },
}
