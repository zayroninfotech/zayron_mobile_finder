'use client'

import { useCallback, useEffect, useRef, useState } from 'react'
import { useSearchParams } from 'next/navigation'
import { Activity, LocateFixed, Radio, Square, Volume2 } from 'lucide-react'
import { PopoverSelect } from '@/shared/components/PopoverSelect'
import { useNotify } from '@/shared/components/ToastProvider'
import { geolocationService } from '@/shared/services/geolocation-service'
import type { Device } from '@/shared/types/device.types'
import { userDeviceApi } from '../services/user-device-api'
import { userLocationApi } from '../services/user-location-api'
import { isUserCacheFresh, userTabCache } from '../services/user-tab-cache'
import { useUserPortal } from './UserPortalShell'

function playSirenTone(): void {
  if (typeof window === 'undefined') return
  const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext
  if (!AudioCtx) return
  try {
    const ctx = new AudioCtx()
    const osc = ctx.createOscillator()
    const gain = ctx.createGain()
    osc.type = 'sine'
    osc.frequency.setValueAtTime(2400, ctx.currentTime)
    gain.gain.setValueAtTime(0.15, ctx.currentTime)
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.7)
    osc.connect(gain)
    gain.connect(ctx.destination)
    osc.start()
    osc.stop(ctx.currentTime + 0.7)
  } catch {
    // Browser autoplay policies can block audio until user interaction
  }
}

export function UserTrackerBeaconView() {
  const searchParams = useSearchParams()
  const notify = useNotify()
  const { setActiveTrackerCount } = useUserPortal()

  const initialCode = searchParams.get('code') ?? ''
  const initialDevicesCache = userTabCache.getDevices()
  const [pairingCode, setPairingCode] = useState(
    initialCode || initialDevicesCache?.devices[0]?.pairing_code || '',
  )
  const [devices, setDevices] = useState<Device[]>(initialDevicesCache?.devices ?? [])
  const [isTracking, setIsTracking] = useState(false)
  const [lastHeartbeat, setLastHeartbeat] = useState<string | null>(null)
  const [lastCoords, setLastCoords] = useState<string | null>(null)
  const [pairedDevice, setPairedDevice] = useState<Device | null>(null)
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null)

  useEffect(() => {
    let cancelled = false
    const cached = userTabCache.getDevices()
    if (isUserCacheFresh(cached?.updatedAt)) {
      return () => {
        cancelled = true
      }
    }
    const timer = setTimeout(() => {
      void userTabCache
        .fetchDevices(false, () => userDeviceApi.getDevices())
        .then((list) => {
          if (cancelled) return
          setDevices(list)
          if (!initialCode && list.length > 0 && list[0].pairing_code) {
            setPairingCode(list[0].pairing_code)
          }
        })
        .catch(() => {})
    }, 120)
    return () => {
      cancelled = true
      clearTimeout(timer)
    }
  }, [initialCode])

  const emitBeacon = useCallback(
    async (withLocation: boolean) => {
      const normalized = pairingCode.trim().toUpperCase()
      if (!normalized) {
        notify.error('Pairing code required', 'Enter a ZF-XXXX-XX pairing code first.')
        return false
      }
      try {
        if (withLocation) {
          const consent = await userLocationApi.getConsent()
          if (!consent.consented && !consent.admin_disabled) {
            await userLocationApi.updateConsent(true)
          }
          const pos = await geolocationService.getCurrentPosition()
          const res = await userDeviceApi.sendBeacon({
            pairing_code: normalized,
            action: 'location',
            latitude: pos.latitude,
            longitude: pos.longitude,
            accuracy_meters: pos.accuracy ?? null,
          })
          setPairedDevice(res.device)
          setLastHeartbeat(new Date().toLocaleTimeString())
          setLastCoords(`${pos.latitude.toFixed(5)}, ${pos.longitude.toFixed(5)}`)
          setActiveTrackerCount(1)
          return true
        }
        const res = await userDeviceApi.sendBeacon({
          pairing_code: normalized,
          action: 'heartbeat',
        })
        setPairedDevice(res.device)
        setLastHeartbeat(new Date().toLocaleTimeString())
        setActiveTrackerCount(1)
        return true
      } catch (err) {
        notify.error(
          'Beacon failed',
          err instanceof Error ? err.message : 'Could not reach tracker endpoint.',
        )
        return false
      }
    },
    [pairingCode, notify, setActiveTrackerCount],
  )

  const handleStart = async () => {
    const ok = await emitBeacon(true)
    if (!ok) {
      const hbOk = await emitBeacon(false)
      if (!hbOk) return
    }
    setIsTracking(true)
    notify.success('Tracker Beacon active', `Streaming heartbeat for ${pairingCode.toUpperCase()}.`)
    if (timerRef.current) clearInterval(timerRef.current)
    timerRef.current = setInterval(() => {
      void emitBeacon(false)
    }, 15_000)
  }

  const handleStop = async () => {
    if (timerRef.current) {
      clearInterval(timerRef.current)
      timerRef.current = null
    }
    setIsTracking(false)
    setActiveTrackerCount(0)
    try {
      await userDeviceApi.sendBeacon({
        pairing_code: pairingCode.trim().toUpperCase(),
        action: 'stop',
      })
    } catch {
      // Ignore stop error
    }
    notify.info('Tracker Beacon stopped', 'Live browser heartbeat paused.')
  }

  useEffect(() => {
    return () => {
      if (timerRef.current) clearInterval(timerRef.current)
    }
  }, [])

  return (
    <div className="w-full space-y-5">
      <div>
        <p className="text-xs font-bold uppercase tracking-wider text-[#4E45DC] dark:text-indigo-400">
          Browser Recovery Agent
        </p>
        <h1 className="mt-0.5 font-bold tracking-tight text-slate-900 dark:text-white text-[clamp(1.75rem,2.4cqi+1rem,2.25rem)]">
          Tracker Beacon
        </h1>
        <p className="mt-1 text-base text-slate-500 dark:text-slate-400">
          Pair this browser tab to an enrolled device code to stream live GPS fixes, heartbeats, and 2.4 kHz recovery tones.
        </p>
      </div>

      <section className="space-y-5 rounded-xl border border-slate-200/90 bg-white p-6 shadow-2xs dark:border-slate-800 dark:bg-[#0F1623]">
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <span
              className={[
                'flex h-10 w-10 items-center justify-center rounded-xl text-white',
                isTracking ? 'bg-emerald-500' : 'bg-[#4E45DC]',
              ].join(' ')}
            >
              <Radio className="h-5 w-5" />
            </span>
            <div>
              <h2 className="text-base font-bold text-slate-900 dark:text-white">
                {pairedDevice ? pairedDevice.name : 'Pairing Handshake'}
              </h2>
              <p className="text-sm text-slate-500 dark:text-slate-400">
                {isTracking
                  ? `Streaming heartbeats${lastHeartbeat ? ` · Last ping ${lastHeartbeat}` : ''}`
                  : 'Enter or select your device pairing code below.'}
              </p>
            </div>
          </div>

          <span
            className={[
              'rounded-full px-3 py-1 text-sm font-semibold',
              isTracking
                ? 'bg-emerald-100 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300'
                : 'bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-400',
            ].join(' ')}
          >
            {isTracking ? 'LIVE' : 'STANDBY'}
          </span>
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div>
            <label
              htmlFor="beacon-pairing-code"
              className="block text-sm font-semibold text-slate-700 dark:text-slate-300"
            >
              Pairing Code
            </label>
            <input
              id="beacon-pairing-code"
              type="text"
              value={pairingCode}
              onChange={(e) => setPairingCode(e.target.value.toUpperCase())}
              placeholder="ZF-XXXX-XX"
              className="mt-1.5 w-full rounded-lg border border-slate-200 bg-white px-3.5 py-2.5 font-mono text-base font-bold uppercase text-slate-900 focus:border-[#4E45DC] focus:outline-none dark:border-slate-700 dark:bg-slate-900 dark:text-white"
            />
          </div>

          {devices.length > 0 ? (
            <div>
              <label
                htmlFor="beacon-device-select"
                className="block text-sm font-semibold text-slate-700 dark:text-slate-300"
              >
                Or Select Enrolled Device
              </label>
              <PopoverSelect
                id="beacon-device-select"
                ariaLabel="Or select enrolled device"
                value={pairingCode}
                variant="user"
                align="start"
                placeholder="Choose a device…"
                triggerClassName="mt-1.5 w-full"
                options={[
                  { value: '', label: 'Choose a device…' },
                  ...devices.map((d) => ({
                    value: d.pairing_code || '',
                    label: `${d.name} (${d.pairing_code})`,
                  })),
                ]}
                onChange={(value) => setPairingCode(value)}
              />
            </div>
          ) : null}
        </div>

        {lastCoords ? (
          <div className="flex items-center gap-2 rounded-lg border border-emerald-200 bg-emerald-50/70 px-3.5 py-2.5 font-mono text-sm text-emerald-800 dark:border-emerald-500/30 dark:bg-emerald-950/30 dark:text-emerald-300">
            <Activity className="h-4 w-4 shrink-0" />
            <span>Latest GPS Fix: {lastCoords}</span>
          </div>
        ) : null}

        <div className="flex flex-wrap items-center gap-2.5 pt-1">
          {!isTracking ? (
            <button
              type="button"
              onClick={() => void handleStart()}
              className="inline-flex cursor-pointer items-center gap-2 rounded-lg bg-[#4E45DC] px-4 py-2.5 text-sm font-semibold text-white hover:bg-[#3F37B8]"
            >
              <LocateFixed className="h-4 w-4" />
              Start Live Tracking
            </button>
          ) : (
            <button
              type="button"
              onClick={() => void handleStop()}
              className="inline-flex cursor-pointer items-center gap-2 rounded-lg border border-rose-200 bg-rose-50 px-4 py-2.5 text-sm font-semibold text-rose-700 hover:bg-rose-100 dark:border-rose-500/30 dark:bg-rose-950/40 dark:text-rose-300"
            >
              <Square className="h-3.5 w-3.5" />
              Stop Tracking
            </button>
          )}

          <button
            type="button"
            onClick={() => {
              playSirenTone()
              notify.info('2.4 kHz Beacon Chime', 'Played local acoustic test tone.')
            }}
            className="inline-flex cursor-pointer items-center gap-2 rounded-lg border border-slate-200 bg-white px-4 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
          >
            <Volume2 className="h-4 w-4" />
            Test 2.4 kHz Siren
          </button>
        </div>
      </section>
    </div>
  )
}
