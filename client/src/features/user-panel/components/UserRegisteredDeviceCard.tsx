'use client'

import Link from 'next/link'
import { useState } from 'react'
import {
  Check,
  Copy,
  Laptop,
  LocateFixed,
  Radio,
  Smartphone,
  Tablet,
  Volume2,
} from 'lucide-react'
import { useNotify } from '@/shared/components/ToastProvider'
import type { Device } from '@/shared/types/device.types'
import type { UserDevice } from '@/shared/types/user.types'
import {
  formatDeviceTypeLabel,
  formatRelativeTime,
  getMarkerStyle,
  isDeviceTrackerActive,
} from '../utils/device-helpers'

interface UserRegisteredDeviceCardProps {
  device: Device | UserDevice
  selected?: boolean
  deleting?: boolean
  onSelect?: (device: Device) => void
  onDelete?: (deviceId: string) => void
  onRing?: (deviceId: string, deviceName: string) => Promise<void>
}

export function UserRegisteredDeviceCard({
  device,
  selected,
  deleting,
  onSelect,
  onDelete,
  onRing,
}: UserRegisteredDeviceCardProps) {
  const notify = useNotify()
  const [copied, setCopied] = useState(false)
  const [isRinging, setIsRinging] = useState(false)

  const isRegistered = 'is_active' in device ? device.is_active : device.is_registered
  const isOnline = isDeviceTrackerActive(device.last_seen, isRegistered)
  const marker = getMarkerStyle(device.marker_color)
  const pairingCode = device.pairing_code || null
  const savedFixes = device.saved_fixes_count ?? 0
  const emailLabel =
    device.device_email || ('user_email' in device ? device.user_email : '') || ''

  const DeviceIcon =
    device.device_type === 'LAPTOP'
      ? Laptop
      : device.device_type === 'TABLET'
        ? Tablet
        : Smartphone

  const handleCopyCode = async () => {
    if (!pairingCode) return
    try {
      await navigator.clipboard.writeText(pairingCode)
      setCopied(true)
      notify.success('Pairing code copied', `${pairingCode} copied to clipboard.`)
      setTimeout(() => setCopied(false), 1800)
    } catch {
      notify.info('Pairing code', pairingCode)
    }
  }

  const handleRingClick = async () => {
    if (!onRing || isRinging) return
    setIsRinging(true)
    try {
      await onRing(device.id, device.name)
    } finally {
      setIsRinging(false)
    }
  }

  return (
    <article
      className={[
        'flex flex-col justify-between rounded-xl border bg-white p-5 shadow-2xs transition-shadow hover:shadow-sm dark:bg-[#0F1623]',
        selected
          ? 'border-[#4E45DC] ring-2 ring-[#4E45DC]/15 dark:border-indigo-400'
          : 'border-slate-200/90 dark:border-slate-800',
      ].join(' ')}
    >
      <div>
        <div className="flex items-start justify-between gap-3">
          <div className="flex min-w-0 items-center gap-3">
            <span
              className={[
                'flex h-10 w-10 shrink-0 items-center justify-center rounded-xl shadow-xs',
                marker.badgeBg,
              ].join(' ')}
            >
              <DeviceIcon className="h-5 w-5" />
            </span>
            <div className="min-w-0">
              {onSelect && 'created_at' in device ? (
                <button
                  type="button"
                  onClick={() => onSelect(device)}
                  className="truncate text-left text-base font-bold text-slate-900 hover:text-[#4E45DC] dark:text-white dark:hover:text-indigo-300"
                >
                  {device.name}
                </button>
              ) : (
                <h3 className="truncate text-base font-bold text-slate-900 dark:text-white">
                  {device.name}
                </h3>
              )}
              {emailLabel ? (
                <p className="truncate text-sm text-slate-500 dark:text-slate-400">
                  {emailLabel}
                </p>
              ) : null}
            </div>
          </div>

          <span
            className={[
              'inline-flex shrink-0 items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-xs font-medium',
              isOnline
                ? 'border-emerald-200 bg-emerald-50 text-emerald-700 dark:border-emerald-500/30 dark:bg-emerald-950/50 dark:text-emerald-300'
                : 'border-slate-200 bg-slate-50 text-slate-600 dark:border-slate-700 dark:bg-slate-800/80 dark:text-slate-400',
            ].join(' ')}
          >
            <span
              className={[
                'h-1.5 w-1.5 rounded-full',
                isOnline ? 'bg-emerald-500' : 'bg-slate-400',
              ].join(' ')}
            />
            {isOnline ? 'Active' : 'Offline'}
          </span>
        </div>

        <div className="mt-4 grid grid-cols-3 gap-2 rounded-lg border border-slate-100 bg-slate-50/80 p-3 dark:border-slate-800 dark:bg-slate-900/60">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wider text-slate-400">
              Device
            </p>
            <p className="mt-1 text-sm font-semibold text-slate-800 dark:text-slate-200">
              {formatDeviceTypeLabel(device.device_type)}
            </p>
          </div>
          <div>
            <p className="text-xs font-semibold uppercase tracking-wider text-slate-400">
              Last Seen
            </p>
            <p className="mt-1 text-sm font-semibold text-slate-800 dark:text-slate-200">
              {formatRelativeTime(device.last_seen)}
            </p>
          </div>
          <div>
            <p className="text-xs font-semibold uppercase tracking-wider text-slate-400">
              Saved Fixes
            </p>
            <p className="mt-1 text-sm font-semibold text-slate-800 dark:text-slate-200">
              {savedFixes}/5
            </p>
          </div>
        </div>

        <div className="mt-3 flex items-center justify-between rounded-lg border border-slate-200/80 bg-slate-50/40 px-3 py-2 dark:border-slate-800 dark:bg-slate-900/40">
          <div className="flex items-center gap-2 text-sm">
            <span className="text-slate-500 dark:text-slate-400">Pairing Code:</span>
            <code className="font-mono font-bold text-slate-900 dark:text-slate-100">
              {pairingCode ?? 'Unavailable'}
            </code>
          </div>
          {pairingCode ? (
            <button
              type="button"
              onClick={() => void handleCopyCode()}
              aria-label={`Copy pairing code ${pairingCode}`}
              title="Copy pairing code"
              className="cursor-pointer rounded-md p-1 text-slate-400 transition-colors hover:bg-slate-200/70 hover:text-slate-900 dark:hover:bg-slate-800 dark:hover:text-white"
            >
              {copied ? (
                <Check className="h-3.5 w-3.5 text-emerald-500" />
              ) : (
                <Copy className="h-3.5 w-3.5" />
              )}
            </button>
          ) : null}
        </div>
      </div>

      <div className="mt-4 flex items-center gap-2">
        <Link
          href={`/find-device?deviceId=${encodeURIComponent(device.id)}`}
          className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-lg bg-[#4E45DC] px-3 py-2 text-sm font-semibold text-white shadow-xs transition-colors hover:bg-[#3F37B8]"
        >
          <LocateFixed className="h-3.5 w-3.5" />
          Locate on Map
        </Link>

        <button
          type="button"
          disabled={isRinging}
          onClick={() => void handleRingClick()}
          className="inline-flex cursor-pointer items-center justify-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm font-semibold text-slate-700 transition-colors hover:bg-slate-50 disabled:opacity-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800"
        >
          <Volume2 className="h-3.5 w-3.5 text-slate-500 dark:text-slate-400" />
          {isRinging ? 'Ringing…' : 'Ring'}
        </button>

        {pairingCode ? (
          <Link
            href={`/track?code=${encodeURIComponent(pairingCode)}`}
            className="inline-flex items-center justify-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm font-semibold text-slate-700 transition-colors hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800"
          >
            <Radio className="h-3.5 w-3.5 text-slate-500 dark:text-slate-400" />
            Track
          </Link>
        ) : null}

        {onDelete ? (
          <button
            type="button"
            disabled={deleting}
            onClick={() => onDelete(device.id)}
            className="inline-flex cursor-pointer items-center justify-center rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-sm font-semibold text-rose-700 transition-colors hover:bg-rose-100 disabled:opacity-50 dark:border-rose-500/30 dark:bg-rose-950/40 dark:text-rose-300"
          >
            {deleting ? 'Removing…' : 'Remove'}
          </button>
        ) : null}
      </div>
    </article>
  )
}
