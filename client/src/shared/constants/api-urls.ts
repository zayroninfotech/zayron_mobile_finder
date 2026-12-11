// # API URL Constants
// Base URLs for API endpoints

const LOOPBACK_HOSTS = new Set(['localhost', '127.0.0.1', '[::1]'])

export function normalizeClientApiBaseUrl(rawUrl?: string): string {
  const trimmed = (rawUrl || '/api/v1').trim().replace(/\/+$/, '') || '/api/v1'
  if (/^[A-Za-z]:[\\/]/.test(trimmed)) {
    const apiMatch = trimmed.match(/\/api(?:\/.*)?$/i)
    return apiMatch ? apiMatch[0] : '/api/v1'
  }
  if (typeof window === 'undefined') {
    return trimmed
  }
  try {
    const targetUrl = new URL(trimmed, window.location.href)
    if (
      targetUrl.origin !== window.location.origin &&
      LOOPBACK_HOSTS.has(targetUrl.hostname) &&
      LOOPBACK_HOSTS.has(window.location.hostname) &&
      (targetUrl.port === window.location.port || targetUrl.port === '8000')
    ) {
      return targetUrl.pathname.replace(/\/+$/, '') || '/api/v1'
    }
  } catch {
    return trimmed
  }
  return trimmed
}

export const API_BASE_URL = normalizeClientApiBaseUrl(process.env.NEXT_PUBLIC_API_BASE_URL)

export const API_ENDPOINTS = {
  // Auth
  csrf: `${API_BASE_URL}/auth/csrf`,
  signup: `${API_BASE_URL}/auth/signup`,
  usernameAvailability: `${API_BASE_URL}/auth/username-availability`,
  emailAvailability: `${API_BASE_URL}/auth/email-availability`,
  signupVerify: `${API_BASE_URL}/auth/signup/verify`,
  signupResendVerification: `${API_BASE_URL}/auth/signup/resend-verification`,
  login: `${API_BASE_URL}/auth/login`,
  logout: `${API_BASE_URL}/auth/logout`,
  refresh: `${API_BASE_URL}/auth/refresh`,
  google: `${API_BASE_URL}/auth/google`,
  passwordResetRequest: `${API_BASE_URL}/auth/password-reset/request`,
  passwordResetConfirm: `${API_BASE_URL}/auth/password-reset/confirm`,

  // User
  me: `${API_BASE_URL}/me`,
  profile: `${API_BASE_URL}/me/profile`,
  settings: `${API_BASE_URL}/me/settings`,
  dashboard: `${API_BASE_URL}/dashboard`,
  liveLocation: `${API_BASE_URL}/live-location`,
  locationConsent: `${API_BASE_URL}/account/location-consent`,
  locations: `${API_BASE_URL}/live-location`,
  loginLocationCapture: `${API_BASE_URL}/account/location-capture`,
  mapConfig: `${API_BASE_URL}/map-config`,
  mapConfigReportError: `${API_BASE_URL}/map-config/report-error`,
  devices: `${API_BASE_URL}/devices`,
  deviceBeacon: `${API_BASE_URL}/devices/beacon`,
  device: (deviceId: string) => `${API_BASE_URL}/devices/${encodeURIComponent(deviceId)}`,
  devicePing: (deviceId: string) => `${API_BASE_URL}/devices/${encodeURIComponent(deviceId)}/ping`,
  deviceRing: (deviceId: string) => `${API_BASE_URL}/devices/${encodeURIComponent(deviceId)}/ring`,

  // SuperAdmin
  saLogin: `${API_BASE_URL}/auth/login`,
  saLogout: `${API_BASE_URL}/auth/logout`,
  saRefresh: `${API_BASE_URL}/auth/refresh`,
  saPasswordResetRequest: `${API_BASE_URL}/auth/password-reset/request`,
  saPasswordResetConfirm: `${API_BASE_URL}/auth/password-reset/confirm`,
  saProfile: `${API_BASE_URL}/superadmin/profile-settings`,
  saMapConfig: `${API_BASE_URL}/superadmin/map-config`,
  saDashboard: `${API_BASE_URL}/superadmin/dashboard`,
  saRefreshSnapshot: `${API_BASE_URL}/superadmin/refresh-snapshot`,
  saAuditLogs: `${API_BASE_URL}/superadmin/audit-logs`,
  saAuditLogsExport: `${API_BASE_URL}/superadmin/audit-logs/export`,
  saUsers: `${API_BASE_URL}/superadmin/users`,
  saUser: (userId: string) =>
    `${API_BASE_URL}/superadmin/users/${encodeURIComponent(userId)}`,
  saUserPasswordReset: (userId: string) =>
    `${API_BASE_URL}/superadmin/users/${encodeURIComponent(userId)}/password-reset`,
  saDevices: `${API_BASE_URL}/superadmin/devices`,
  saDevice: (deviceId: string) =>
    `${API_BASE_URL}/superadmin/devices/${encodeURIComponent(deviceId)}`,
  saLocations: `${API_BASE_URL}/superadmin/live-locations`,
  saLocationOverride: (userId: string) =>
    `${API_BASE_URL}/superadmin/live-locations/${encodeURIComponent(userId)}`,
  saBanners: `${API_BASE_URL}/superadmin/banners`,
} as const





// export const API_BASE_URL = process.env.NEXT_PUBLIC_API_BASE_URL || '/api/v1'

// export const API_ENDPOINTS = {
//   // Auth
//   csrf: `${API_BASE_URL}/auth/csrf`,
//   signup: `${API_BASE_URL}/auth/signup`,
//   signupVerify: `${API_BASE_URL}/auth/signup/verify`,
//   signupResendVerification: `${API_BASE_URL}/auth/signup/resend-verification`,
//   login: `${API_BASE_URL}/auth/login`,
//   logout: `${API_BASE_URL}/auth/logout`,
//   refresh: `${API_BASE_URL}/auth/refresh`,
//   google: `${API_BASE_URL}/auth/google`,
//   passwordResetRequest: `${API_BASE_URL}/auth/password-reset/request`,
//   passwordResetConfirm: `${API_BASE_URL}/auth/password-reset/confirm`,

//   // User
//   me: `${API_BASE_URL}/me`,
//   profile: `${API_BASE_URL}/me/profile`,
//   settings: `${API_BASE_URL}/me/settings`,
//   dashboard: `${API_BASE_URL}/dashboard`,
//   liveLocation: `${API_BASE_URL}/live-location`,
//   locationConsent: `${API_BASE_URL}/account/location-consent`,
//   locations: `${API_BASE_URL}/live-location`,
//   loginLocationCapture: `${API_BASE_URL}/account/location-capture`,
//   devices: `${API_BASE_URL}/devices`,
//   device: (deviceId: string) => `${API_BASE_URL}/devices/${encodeURIComponent(deviceId)}`,
//   devicePing: (deviceId: string) => `${API_BASE_URL}/devices/${encodeURIComponent(deviceId)}/ping`,
//   deviceRing: (deviceId: string) => `${API_BASE_URL}/devices/${encodeURIComponent(deviceId)}/ring`,

//   // SuperAdmin
//   saLogin: `${API_BASE_URL}/auth/login`,
//   saLogout: `${API_BASE_URL}/auth/logout`,
//   saRefresh: `${API_BASE_URL}/auth/refresh`,
//   saPasswordResetRequest: `${API_BASE_URL}/auth/password-reset/request`,
//   saPasswordResetConfirm: `${API_BASE_URL}/auth/password-reset/confirm`,
//   saProfile: `${API_BASE_URL}/superadmin/profile-settings`,
//   saDashboard: `${API_BASE_URL}/superadmin/dashboard`,
//   saUsers: `${API_BASE_URL}/superadmin/users`,
//   saUser: (userId: string) =>
//     `${API_BASE_URL}/superadmin/users/${encodeURIComponent(userId)}`,
//   saUserPasswordReset: (userId: string) =>
//     `${API_BASE_URL}/superadmin/users/${encodeURIComponent(userId)}/password-reset`,
//   saDevices: `${API_BASE_URL}/superadmin/devices`,
//   saDevice: (deviceId: string) =>
//     `${API_BASE_URL}/superadmin/devices/${encodeURIComponent(deviceId)}`,
//   saLocations: `${API_BASE_URL}/superadmin/live-locations`,
//   saLocationOverride: (userId: string) =>
//     `${API_BASE_URL}/superadmin/live-locations/${encodeURIComponent(userId)}`,
//   saBanners: `${API_BASE_URL}/superadmin/banners`,
// } as const
