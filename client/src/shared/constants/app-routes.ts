// # Application Routes
// Centralized route definitions

export const APP_ROUTES = {
  // Public
  home: '/',
  auth: '/auth',

  // User account and portal
  account: '/account',
  accountSignup: '/account/signup',
  accountResetPassword: '/account/reset-password',
  dashboard: '/dashboard',
  liveLocation: '/live-location',
  findDevice: '/find-device',
  profile: '/profile',
  accountSettings: '/account-settings',

  // SuperAdmin Panel (protected)
  superadmin: '/superadmin',
  saResetPassword: '/superadmin/reset-password',
  saDashboard: '/superadmin/dashboard',
  saLiveLocation: '/superadmin/live-location',
  saFindDevice: '/superadmin/find-device',
  saUsers: '/superadmin/users',
  saProfileSettings: '/superadmin/profile-settings',
  saAuditLog: '/superadmin/audit-log',
  saConfiguration: '/superadmin/configuration',
  saUser: (userId: string) => `/superadmin/users/${encodeURIComponent(userId)}`,
} as const

export type AppRoute =
  | Exclude<typeof APP_ROUTES[keyof typeof APP_ROUTES], (...args: never[]) => string>
  | ReturnType<typeof APP_ROUTES.saUser>
