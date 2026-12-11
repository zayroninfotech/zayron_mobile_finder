// # Location Types
// Location tracking types

import type { UserActivityEvent } from './user.types'

export interface LocationUpdate {
  id: string
  login_count: number | null
  latitude: number | null
  longitude: number | null
  accuracy_meters: number | null
  capture_status:
    | 'PENDING'
    | 'CAPTURED'
    | 'DECLINED'
    | 'PERMISSION_DENIED'
    | 'UNAVAILABLE'
    | 'RESTRICTED'
    | 'REVOKED'
  created_at: string
  user_id?: string
  user_name?: string
}

export type LocationPermissionMode =
  | 'until_close'
  | '24_hours'
  | '1_week'
  | 'forever'
  | 'browser_disabled'

export interface LocationPermissionState {
  allow_until_close: boolean
  allow_24h: boolean
  allow_24h_expires_at: string | null
  allow_1w: boolean
  allow_1w_expires_at: string | null
  allow_forever: boolean
  reask_after: string | null
  active_mode: 'until_close' | '24_hours' | '1_week' | 'forever' | null
  should_prompt: boolean
}

export interface LocationConsent {
  consented: boolean
  location_consent_updated_at: string | null
  sharing_enabled?: boolean
  admin_disabled?: boolean
  should_prompt_location?: boolean
  location_permission?: LocationPermissionState
}

export interface LocationHistoryResponse {
  consented: boolean
  locations: LocationUpdate[]
  events?: UserActivityEvent[]
}

export interface LocationUpdateRequest {
  latitude: number
  longitude: number
  accuracy_meters?: number | null
}

export interface LocationUpdateResponse {
  location: LocationUpdate
  retained_location_count: number
}

export interface LoginLocationState extends LocationConsent {
  current_login: LocationUpdate | null
}

export type LoginLocationCaptureStatus =
  | 'CAPTURED'
  | 'DECLINED'
  | 'PERMISSION_DENIED'
  | 'UNAVAILABLE'
  | 'RESTRICTED'
