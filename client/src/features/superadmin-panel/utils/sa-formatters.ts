import type { SuperAdminAuditRecord } from '../services/sa-dashboard-api'
import type { DeviceMarkerColor, DeviceType } from '@/shared/types/device.types'

export const TRACKER_ACTIVE_WINDOW_MS = 90_000

export function isDeviceOnline(
  lastSeen: string | null | undefined,
  isActive = true,
): boolean {
  if (!isActive || !lastSeen) return false
  const ms = Date.parse(lastSeen)
  if (!Number.isFinite(ms)) return false
  return Date.now() - ms <= TRACKER_ACTIVE_WINDOW_MS
}

export function formatRelativeTime(timestamp: string | null | undefined): string {
  if (!timestamp) return 'Never'
  const dt = new Date(timestamp)
  if (Number.isNaN(dt.getTime())) return 'Never'
  const sec = Math.max(0, Math.floor((Date.now() - dt.getTime()) / 1000))
  if (sec < 45) return 'Just now'
  const min = Math.floor(sec / 60)
  if (min < 60) return `${min}m ago`
  const hr = Math.floor(min / 60)
  if (hr < 24) return `${hr}h ago`
  const days = Math.floor(hr / 24)
  if (days < 30) return `${days}d ago`
  return dt.toLocaleDateString()
}

export function describeAuditRecord(event: SuperAdminAuditRecord): {
  badge: string
  details: string
  coords: string
  status: 'SUCCESS' | 'OFFLINE'
} {
  const meta = event.metadata ?? {}
  const latRaw = meta.latitude
  const lngRaw = meta.longitude
  const lat =
    typeof latRaw === 'string' || typeof latRaw === 'number' ? Number(latRaw) : null
  const lng =
    typeof lngRaw === 'string' || typeof lngRaw === 'number' ? Number(lngRaw) : null
  const coords =
    lat !== null && lng !== null && Number.isFinite(lat) && Number.isFinite(lng)
      ? `${lat.toFixed(4)}, ${lng.toFixed(4)}`
      : '—'
  const acc =
    meta.accuracy_meters !== null && meta.accuracy_meters !== undefined
      ? ` (±${Math.round(Number(meta.accuracy_meters))}m)`
      : ''

  if (event.action === 'user.location.updated') {
    return {
      badge: 'LOCATION_FIX',
      details: meta.device_name
        ? `Saved ${String(meta.device_name)} GPS location${acc}`
        : `Saved browser location${acc}`,
      coords,
      status: 'SUCCESS',
    }
  }
  if (event.action === 'user.login_location.recorded') {
    const captured = meta.capture_status === 'CAPTURED'
    return {
      badge: 'LOCATION_FIX',
      details: captured
        ? `Saved operator browser location${acc}`
        : `Location decision: ${String(meta.capture_status || 'recorded')}`,
      coords,
      status: captured ? 'SUCCESS' : 'OFFLINE',
    }
  }
  if (
    event.action === 'user.login.succeeded' ||
    event.action === 'superadmin.login.succeeded' ||
    event.action === 'auth.login.succeeded'
  ) {
    return {
      badge: 'AUTH_LOGIN',
      details: `Signed in (${event.username_role || 'USER'})`,
      coords: '—',
      status: 'SUCCESS',
    }
  }
  if (event.action === 'superadmin.audit_logs.exported') {
    return {
      badge: 'AUDIT_EXPORTED',
      details: `Exported ${String(meta.exported_count ?? 0)} audit ledger row(s)`,
      coords: '—',
      status: 'SUCCESS',
    }
  }
  if (event.action === 'superadmin.snapshot.refreshed') {
    return {
      badge: 'REFRESH_SNAPSHOT',
      details: `Refreshed dashboard snapshot (${String(meta.result_count ?? 0)} device(s))`,
      coords: '—',
      status: 'SUCCESS',
    }
  }
  if (event.action === 'superadmin.devices.searched') {
    return {
      badge: 'FLEET_QUERY',
      details: `Inspected enrolled fleet (${String(meta.result_count ?? 0)} device(s))`,
      coords: '—',
      status: 'SUCCESS',
    }
  }
  if (event.action === 'superadmin.live_locations.viewed') {
    return {
      badge: 'LOCATIONS_VIEWED',
      details: `Queried ${String(meta.returned_users ?? 0)} consented user coordinate trail(s)`,
      coords: '—',
      status: 'SUCCESS',
    }
  }
  if (event.action === 'user.devices.viewed') {
    return {
      badge: 'DEVICE_SYNC',
      details: `Synced ${String(meta.result_count ?? 0)} enrolled device(s)`,
      coords: '—',
      status: 'SUCCESS',
    }
  }
  if (event.action === 'auth.password_reset.requested') {
    return {
      badge: 'PASSWORD_RESET',
      details: `Requested password reset code${meta.role ? ` (${String(meta.role)})` : ''}`,
      coords: '—',
      status: 'SUCCESS',
    }
  }
  if (event.action === 'user.device.enrolled') {
    return {
      badge: 'DEVICE_ENROLLED',
      details: `Registered ${String(meta.device_type || 'device').toLowerCase()} ${String(meta.device_name || '')} (${String(meta.pairing_code || '')})`.trim(),
      coords: '—',
      status: 'SUCCESS',
    }
  }
  if (event.action === 'user.device.ring.requested') {
    return {
      badge: 'RING_OFFLINE',
      details: `Dispatched RING to ${String(meta.device_name || 'device')} (tracker offline)`,
      coords: '—',
      status: 'OFFLINE',
    }
  }
  if (event.action === 'superadmin.user.suspended') {
    return {
      badge: 'USER_SUSPENDED',
      details: `Suspended account ${String(meta.target_email || event.target_id || '')}`.trim(),
      coords: '—',
      status: 'SUCCESS',
    }
  }
  if (event.action === 'superadmin.user.activated') {
    return {
      badge: 'USER_ACTIVATED',
      details: `Activated account ${String(meta.target_email || event.target_id || '')}`.trim(),
      coords: '—',
      status: 'SUCCESS',
    }
  }
  if (
    event.action === 'user.location_history.cleared' ||
    event.action === 'superadmin.location_history.cleared'
  ) {
    return {
      badge: 'HISTORY_CLEARED',
      details: `Cleared ${String(meta.cleared_count ?? 0)} location fixes`,
      coords: '—',
      status: 'SUCCESS',
    }
  }

  return {
    badge: event.action.toUpperCase().replaceAll('.', '_'),
    details: event.target_type
      ? `${event.target_type} ${event.target_id ?? ''}`.trim()
      : event.action,
    coords,
    status: meta.status === 'OFFLINE' ? 'OFFLINE' : 'SUCCESS',
  }
}

export function getDeviceColorClass(color?: DeviceMarkerColor): string {
  switch (color) {
    case 'sky':
      return 'bg-sky-500 text-white'
    case 'emerald':
      return 'bg-emerald-500 text-white'
    case 'amber':
      return 'bg-amber-500 text-slate-950'
    case 'crimson':
      return 'bg-rose-500 text-white'
    default:
      return 'bg-[#4E45DC] text-white'
  }
}

export function formatDeviceType(type?: DeviceType): string {
  if (type === 'LAPTOP') return 'Laptop'
  if (type === 'TABLET') return 'Tablet'
  return 'Phone'
}
