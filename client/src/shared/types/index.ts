// # Shared Types Index
// Export all shared types for easy importing

export type { User, AuthTokens, LoginCredentials, SignupData, GoogleLoginData, AuthResponse } from './auth.types'
export type { UserProfile, UserDevice, UserActivityEvent } from './user.types'
export type {
  Device,
  DeviceRegistration,
  DeviceType,
  DeviceMarkerColor,
  RingDeviceRequest,
} from './device.types'
export type { LocationUpdate, LocationConsent, LocationHistoryResponse, LocationUpdateRequest, LocationUpdateResponse } from './location.types'
export type { Banner, BannerCreateRequest, BannerUpdateRequest } from './banner.types'