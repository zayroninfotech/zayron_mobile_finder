// # Device Types
// Device management types

import type { LocationUpdate } from './location.types'

export type DeviceType = 'PHONE' | 'LAPTOP' | 'TABLET'
export type DeviceMarkerColor = 'zayro' | 'sky' | 'emerald' | 'amber' | 'crimson'

export interface Device {
  id: string
  user_id: string
  user_email?: string
  name: string
  device_email?: string
  device_type?: DeviceType
  marker_color?: DeviceMarkerColor
  pairing_code?: string
  saved_fixes_count?: number
  is_active: boolean
  last_location: LocationUpdate | null
  last_seen: string | null
  created_at: string
  updated_at: string
}

export interface DeviceRegistration {
  name: string
  device_token?: string
  device_email?: string
  device_type?: DeviceType
  marker_color?: DeviceMarkerColor
  tracking_consent?: boolean
}

export interface RingDeviceRequest {
  device_id: string
}