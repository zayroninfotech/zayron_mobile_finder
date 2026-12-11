import type { DeviceMarkerColor, DeviceType } from '@/shared/types/device.types'

export const TRACKER_ACTIVE_WINDOW_MS = 90_000

export function isDeviceTrackerActive(
  lastSeen: string | null | undefined,
  isRegistered = true,
): boolean {
  if (!isRegistered || !lastSeen) return false
  const parsed = Date.parse(lastSeen)
  if (!Number.isFinite(parsed)) return false
  return Date.now() - parsed <= TRACKER_ACTIVE_WINDOW_MS
}

export function formatRelativeTime(timestamp: string | null | undefined): string {
  if (!timestamp) return 'Never'
  const date = new Date(timestamp)
  if (Number.isNaN(date.getTime())) return 'Never'
  const diffSec = Math.max(0, Math.floor((Date.now() - date.getTime()) / 1000))
  if (diffSec < 45) return 'Just now'
  const diffMin = Math.floor(diffSec / 60)
  if (diffMin < 60) return `${diffMin}m ago`
  const diffHr = Math.floor(diffMin / 60)
  if (diffHr < 24) return `${diffHr}h ago`
  const diffDays = Math.floor(diffHr / 24)
  if (diffDays < 30) return `${diffDays}d ago`
  return date.toLocaleDateString()
}

export function formatDeviceTypeLabel(type?: DeviceType): string {
  if (type === 'LAPTOP') return 'Laptop'
  if (type === 'TABLET') return 'Tablet'
  return 'Phone'
}

export const MARKER_COLOR_STYLES: Record<
  DeviceMarkerColor,
  { badgeBg: string; dot: string; label: string; hex: string }
> = {
  zayro: {
    badgeBg: 'bg-[#4E45DC] text-white',
    dot: 'bg-[#4E45DC]',
    label: 'Zayro',
    hex: '#4E45DC',
  },
  sky: {
    badgeBg: 'bg-sky-500 text-white',
    dot: 'bg-sky-500',
    label: 'Sky',
    hex: '#0EA5E9',
  },
  emerald: {
    badgeBg: 'bg-emerald-500 text-white',
    dot: 'bg-emerald-500',
    label: 'Emerald',
    hex: '#10B981',
  },
  amber: {
    badgeBg: 'bg-amber-500 text-white',
    dot: 'bg-amber-500',
    label: 'Amber',
    hex: '#F59E0B',
  },
  crimson: {
    badgeBg: 'bg-rose-500 text-white',
    dot: 'bg-rose-500',
    label: 'Crimson',
    hex: '#F43F5E',
  },
}

export function getMarkerStyle(color?: DeviceMarkerColor) {
  return MARKER_COLOR_STYLES[color ?? 'zayro'] ?? MARKER_COLOR_STYLES.zayro
}
