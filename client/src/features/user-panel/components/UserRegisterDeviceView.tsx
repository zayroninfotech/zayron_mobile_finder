'use client'

import { useEffect, useState } from 'react'
import Link from 'next/link'
import {
  Check,
  CheckCircle2,
  Copy,
  Laptop,
  LocateFixed,
  PlusCircle,
  Radio,
  Smartphone,
  Tablet,
} from 'lucide-react'
import { useNotify } from '@/shared/components/ToastProvider'
import { broadcastTabEvent } from '@/shared/services/tab-sync-channel'
import type {
  Device,
  DeviceMarkerColor,
  DeviceType,
} from '@/shared/types/device.types'
import { userDeviceApi } from '../services/user-device-api'
import { userTabCache } from '../services/user-tab-cache'
import { MARKER_COLOR_STYLES } from '../utils/device-helpers'
import { TrackingGuideCard } from './TrackingGuideCard'
import { useUserPortal } from './UserPortalShell'

const DEVICE_TYPES: Array<{
  value: DeviceType
  label: string
  icon: typeof Smartphone
}> = [
  { value: 'PHONE', label: 'Phone', icon: Smartphone },
  { value: 'LAPTOP', label: 'Laptop', icon: Laptop },
  { value: 'TABLET', label: 'Tablet', icon: Tablet },
]

const COLOR_OPTIONS: DeviceMarkerColor[] = [
  'zayro',
  'sky',
  'emerald',
  'amber',
  'crimson',
]

export function UserRegisterDeviceView() {
  const { user, setActiveTrackerCount } = useUserPortal()
  const notify = useNotify()

  const [deviceName, setDeviceName] = useState('')
  const [deviceEmail, setDeviceEmail] = useState(user?.email ?? '')
  const [deviceType, setDeviceType] = useState<DeviceType>('PHONE')
  const [markerColor, setMarkerColor] = useState<DeviceMarkerColor>('zayro')
  const [consentChecked, setConsentChecked] = useState(false)
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [createdDevice, setCreatedDevice] = useState<Device | null>(null)
  const [copied, setCopied] = useState(false)

  useEffect(() => {
    if (user?.email && !deviceEmail) {
      setDeviceEmail(user.email)
    }
  }, [user?.email, deviceEmail])

  const handleSubmit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    if (isSubmitting) return

    const trimmedName = deviceName.trim()
    const trimmedEmail = deviceEmail.trim()
    if (!trimmedName) {
      notify.error('Device name required', 'Enter a name like Primary Smartphone or Work Laptop.')
      return
    }
    if (!trimmedEmail || !trimmedEmail.includes('@')) {
      notify.error('Valid Gmail required', 'Enter a valid Gmail address for this device.')
      return
    }
    if (!consentChecked) {
      notify.error(
        'Consent required',
        'Please confirm Explicit Tracking Consent before registering the device.',
      )
      return
    }

    setIsSubmitting(true)
    try {
      const device = await userDeviceApi.registerDevice({
        name: trimmedName,
        device_email: trimmedEmail,
        device_type: deviceType,
        marker_color: markerColor,
        tracking_consent: true,
      })
      setCreatedDevice(device)
      setDeviceName('')
      setConsentChecked(false)
      setActiveTrackerCount(1)
      userTabCache.invalidateData()
      broadcastTabEvent({
        type: 'user.device_enrolled',
        rawDevice: device,
        device: {
          id: device.id,
          name: device.name,
          device_email: device.device_email,
          device_type: device.device_type,
          marker_color: device.marker_color,
          pairing_code: device.pairing_code,
          saved_fixes_count: device.saved_fixes_count ?? 0,
          is_registered: device.is_active,
          last_seen: device.last_seen ?? null,
          location: device.last_location ?? null,
        },
      })
      notify.success(
        'Device enrolled',
        `${device.name} registered with pairing code ${device.pairing_code || 'generated'}.`,
      )
    } catch (err) {
      notify.error(
        'Enrollment failed',
        err instanceof Error ? err.message : 'Unable to register this device.',
      )
    } finally {
      setIsSubmitting(false)
    }
  }

  const handleCopyCode = async () => {
    if (!createdDevice?.pairing_code) return
    try {
      await navigator.clipboard.writeText(createdDevice.pairing_code)
      setCopied(true)
      notify.success('Pairing code copied', createdDevice.pairing_code)
      setTimeout(() => setCopied(false), 1800)
    } catch {
      notify.info('Pairing code', createdDevice.pairing_code)
    }
  }

  return (
    <div className="w-full space-y-5">
      <div>
        <h1 className="font-bold tracking-tight text-slate-900 dark:text-white text-[clamp(1.75rem,2.4cqi+1rem,2.25rem)]">
          Enroll a New Device
        </h1>
        <p className="mt-1 text-base text-slate-500 dark:text-slate-400">
          Generate a unique ZF-XXXX-XX pairing code to link any browser tab to your live device fleet.
        </p>
      </div>

      <TrackingGuideCard storageKey="zf-register-guide-dismissed" />

      {createdDevice ? (
        <section
          aria-label="Generated pairing code"
          className="rounded-xl border border-emerald-200 bg-emerald-50/70 p-5 dark:border-emerald-500/30 dark:bg-emerald-950/30"
        >
          <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
            <div className="space-y-1">
              <div className="flex items-center gap-2 text-emerald-700 dark:text-emerald-300">
                <CheckCircle2 className="h-4 w-4" />
                <span className="text-sm font-bold uppercase tracking-wider">
                  Device Enrolled Successfully
                </span>
              </div>
              <h2 className="text-lg font-bold text-slate-900 dark:text-white">
                {createdDevice.name}
              </h2>
              <div className="flex items-center gap-2 pt-1">
                <span className="text-sm text-slate-600 dark:text-slate-300">
                  Pairing Code:
                </span>
                <code className="rounded-md border border-emerald-300 bg-white px-2.5 py-1 font-mono text-base font-bold text-slate-900 dark:border-emerald-500/40 dark:bg-slate-900 dark:text-white">
                  {createdDevice.pairing_code}
                </code>
                <button
                  type="button"
                  onClick={() => void handleCopyCode()}
                  className="inline-flex cursor-pointer items-center gap-1 rounded-md border border-slate-200 bg-white px-2.5 py-1 text-sm font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
                >
                  {copied ? (
                    <Check className="h-3.5 w-3.5 text-emerald-500" />
                  ) : (
                    <Copy className="h-3.5 w-3.5" />
                  )}
                  {copied ? 'Copied' : 'Copy'}
                </button>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <Link
                href={`/track?code=${encodeURIComponent(createdDevice.pairing_code || '')}`}
                className="inline-flex items-center gap-1.5 rounded-lg bg-[#4E45DC] px-3.5 py-2 text-sm font-semibold text-white hover:bg-[#3F37B8]"
              >
                <Radio className="h-3.5 w-3.5" />
                Open /track Beacon
              </Link>
              <Link
                href={`/find-device?deviceId=${encodeURIComponent(createdDevice.id)}`}
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
              >
                <LocateFixed className="h-3.5 w-3.5" />
                Locate on Map
              </Link>
            </div>
          </div>
        </section>
      ) : null}

      <form
        onSubmit={(e) => void handleSubmit(e)}
        noValidate
        className="space-y-5 rounded-xl border border-slate-200/90 bg-white p-5 shadow-2xs dark:border-slate-800 dark:bg-[#0F1623] sm:p-6"
      >
        <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
          <div>
            <label
              htmlFor="device-name-input"
              className="block text-sm font-semibold text-slate-800 dark:text-slate-200"
            >
              Device Name <span className="text-rose-500">*</span>
            </label>
            <input
              id="device-name-input"
              type="text"
              value={deviceName}
              onChange={(e) => setDeviceName(e.target.value)}
              placeholder="e.g. Primary Smartphone or Work Laptop"
              maxLength={100}
              className="mt-1.5 w-full rounded-lg border border-slate-200 bg-white px-3.5 py-2.5 text-base text-slate-900 placeholder:text-slate-400 focus:border-[#4E45DC] focus:outline-none focus:ring-2 focus:ring-[#4E45DC]/15 dark:border-slate-700 dark:bg-slate-900 dark:text-white dark:placeholder:text-slate-500"
            />
          </div>

          <div>
            <label
              htmlFor="device-email-input"
              className="block text-sm font-semibold text-slate-800 dark:text-slate-200"
            >
              Device Gmail <span className="text-rose-500">*</span>
            </label>
            <input
              id="device-email-input"
              type="email"
              value={deviceEmail}
              onChange={(e) => setDeviceEmail(e.target.value)}
              placeholder="name@gmail.com"
              className="mt-1.5 w-full rounded-lg border border-slate-200 bg-white px-3.5 py-2.5 text-base text-slate-900 placeholder:text-slate-400 focus:border-[#4E45DC] focus:outline-none focus:ring-2 focus:ring-[#4E45DC]/15 dark:border-slate-700 dark:bg-slate-900 dark:text-white dark:placeholder:text-slate-500"
            />
          </div>
        </div>

        <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
          <div>
            <p className="text-sm font-semibold text-slate-800 dark:text-slate-200">
              Device Type <span className="text-rose-500">*</span>
            </p>
            <div className="mt-2 grid grid-cols-3 gap-2.5">
              {DEVICE_TYPES.map((option) => {
                const Icon = option.icon
                const active = deviceType === option.value
                return (
                  <button
                    key={option.value}
                    type="button"
                    aria-pressed={active}
                    onClick={() => setDeviceType(option.value)}
                    className={[
                      'flex cursor-pointer flex-col items-center justify-center gap-1.5 rounded-xl border px-3 py-3 text-sm font-semibold transition-all',
                      active
                        ? 'border-[#4E45DC] bg-indigo-50/70 text-[#4E45DC] ring-1 ring-[#4E45DC]/20 dark:border-indigo-400 dark:bg-indigo-950/50 dark:text-indigo-300'
                        : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300 dark:hover:bg-slate-800',
                    ].join(' ')}
                  >
                    <Icon className="h-4 w-4" />
                    <span>{option.label}</span>
                  </button>
                )
              })}
            </div>
          </div>

          <div>
            <p className="text-sm font-semibold text-slate-800 dark:text-slate-200">
              Marker Color <span className="text-rose-500">*</span>
            </p>
            <div className="mt-2 flex flex-wrap items-center gap-2">
              {COLOR_OPTIONS.map((colorKey) => {
                const style = MARKER_COLOR_STYLES[colorKey]
                const active = markerColor === colorKey
                return (
                  <button
                    key={colorKey}
                    type="button"
                    aria-pressed={active}
                    onClick={() => setMarkerColor(colorKey)}
                    className={[
                      'inline-flex cursor-pointer items-center gap-2 rounded-full border px-3.5 py-2 text-sm font-semibold transition-all',
                      active
                        ? 'border-slate-900 bg-white text-slate-900 ring-2 ring-slate-900/10 dark:border-white dark:bg-slate-900 dark:text-white dark:ring-white/15'
                        : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300 dark:hover:bg-slate-800',
                    ].join(' ')}
                  >
                    <span className={['h-2.5 w-2.5 rounded-full', style.dot].join(' ')} />
                    <span>{style.label}</span>
                  </button>
                )
              })}
            </div>
          </div>
        </div>

        <label
          htmlFor="explicit-tracking-consent"
          className="flex cursor-pointer items-start gap-3 rounded-xl border border-slate-200/80 bg-slate-50/70 p-4 dark:border-slate-800 dark:bg-slate-900/40"
        >
          <input
            id="explicit-tracking-consent"
            type="checkbox"
            checked={consentChecked}
            onChange={(e) => setConsentChecked(e.target.checked)}
            className="mt-0.5 h-4 w-4 shrink-0 rounded border-slate-300 text-[#4E45DC] focus:ring-[#4E45DC]"
          />
          <span className="text-sm leading-relaxed text-slate-600 dark:text-slate-300">
            <strong className="font-semibold text-slate-900 dark:text-white">
              Explicit Tracking Consent *:
            </strong>{' '}
            I confirm that I own or have explicit permission to track this device via the browser tracker beacon, store up to 5 rolling GPS coordinates, and trigger remote acoustic recovery sirens.
          </span>
        </label>

        <div className="flex flex-col gap-3 border-t border-slate-100 pt-4 dark:border-slate-800 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-2 text-sm text-slate-500 dark:text-slate-400">
            <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-500" />
            <span>Creates a persistent device record &amp; unique ZF-XXXX-XX pairing code.</span>
          </div>
          <button
            type="submit"
            disabled={isSubmitting}
            className="inline-flex cursor-pointer items-center justify-center gap-2 rounded-lg bg-[#4E45DC] px-5 py-2.5 text-sm font-semibold text-white shadow-xs transition-colors hover:bg-[#3F37B8] disabled:opacity-60"
          >
            <PlusCircle className="h-4 w-4" />
            {isSubmitting ? 'Registering…' : 'Register Device & Generate Code'}
          </button>
        </div>
      </form>
    </div>
  )
}
