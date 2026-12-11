// # Auth Types
// Shared authentication types

import type { LocationPermissionState } from './location.types'

export interface User {
  id: string
  email: string
  username: string
  full_name: string
  email_verified: boolean
  phone: string | null
  phone_verified: boolean
  role: 'USER' | 'SUPERADMIN'
  is_active: boolean
  must_change_password: boolean
  login_otp_exempt?: boolean
  location_consent: boolean
  location_consent_updated_at: string | null
  location_permission?: LocationPermissionState
  login_count: number
  last_login: string | null
  acoustic_alerts_enabled?: boolean
  sms_alerts_enabled?: boolean
  date_joined?: string | null
}

export interface AuthTokens {
  access: string
  refresh: string
}

export interface LoginCredentials {
  identifier: string
  password: string
}

export interface SignupData {
  full_name: string
  username: string
  email: string
  password: string
}

export interface GoogleLoginData {
  id_token: string
}

export interface AuthResponse {
  success: boolean
  data?: {
    account: User
    must_change_password: boolean
  }
  error?: {
    code: string
    message: string
  }
}

export interface SignupResponse {
  success: boolean
  data?: {
    email_verification_required: boolean
    email: string
  }
  error?: {
    code: string
    message: string
  }
}
