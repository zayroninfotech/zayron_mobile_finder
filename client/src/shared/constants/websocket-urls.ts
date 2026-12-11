// # WebSocket URL Constants

export const WS_BASE_URL = process.env.NEXT_PUBLIC_WS_BASE_URL || 'ws://localhost:8000'

export const WS_ENDPOINTS = {
  userLocation: `${WS_BASE_URL}/ws/user/location/`,
  saBroadcast: `${WS_BASE_URL}/ws/superadmin/broadcast/`,
} as const
