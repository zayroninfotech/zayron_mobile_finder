// # User Types
// User panel specific types

import type { User } from './auth.types'
import type { LocationUpdate } from './location.types'
import type { DeviceMarkerColor, DeviceType } from './device.types'

export interface UserProfile extends User {
  // Extended profile fields for user panel
}

export interface UserDevice {
  id: string
  name: string
  device_email?: string
  device_type?: DeviceType
  marker_color?: DeviceMarkerColor
  pairing_code?: string
  saved_fixes_count?: number
  is_registered: boolean
  last_seen: string | null
  location: LocationUpdate | null
}

export interface UserActivityEvent {
  id: string
  action: string
  target_type?: string
  target_id?: string | null
  metadata: Record<string, unknown>
  timestamp: string
}