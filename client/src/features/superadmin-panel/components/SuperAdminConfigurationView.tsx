'use client'

import React, { useEffect, useId, useRef, useState } from 'react'
import {
  AlertTriangle,
  Eye,
  EyeOff,
  Globe,
  Layers,
  Map as MapIcon,
  ShieldCheck,
  SlidersHorizontal,
} from 'lucide-react'
import { useNotify } from '@/shared/components/ToastProvider'
import {
  validateGoogleMapsApiKeyFormat,
  verifyGoogleMapsApiKey,
} from '@/shared/services/google-maps-api'
import {
  activateLeafletProvider,
  activateVerifiedGoogleProvider,
  resetMapProviderConfig,
  resolveActiveMapEngine,
  saveMapProviderConfigToServer,
  syncMapProviderConfigFromServer,
  updateMapProviderConfig,
  useMapProviderConfig,
  type ActiveMapProvider,
  type MapResolutionReason,
} from '@/shared/services/map-provider-config'

type ConfigSubTab = 'map' | 'auth' | 'empty'
type PairingTtl = '5m' | '15m' | '30m'

interface SubTabItem {
  id: ConfigSubTab
  label: string
  icon: typeof MapIcon
}

const SUB_TABS: readonly SubTabItem[] = [
  { id: 'map', label: 'Map Config', icon: MapIcon },
  { id: 'empty', label: 'Empty Config', icon: SlidersHorizontal },
]

const TTL_OPTIONS: readonly PairingTtl[] = ['5m', '15m', '30m']

interface ConfigSwitchProps {
  checked: boolean
  label: string
  onChange: (next: boolean) => void
}

function ConfigSwitch({ checked, label, onChange }: ConfigSwitchProps) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      onClick={() => onChange(!checked)}
      className={[
        'relative inline-flex h-6 w-11 shrink-0 cursor-pointer items-center rounded-full border transition-colors duration-200 focus:outline-none focus-visible:ring-2 focus-visible:ring-sovereign-gold',
        checked
          ? 'border-sovereign-gold bg-sovereign-gold'
          : 'border-slate-300 bg-slate-200 dark:border-slate-700 dark:bg-[#070B12]',
      ].join(' ')}
    >
      <span
        aria-hidden="true"
        className={[
          'pointer-events-none inline-block h-4 w-4 rounded-full transition-transform duration-200',
          checked
            ? 'translate-x-5.5 bg-slate-950'
            : 'translate-x-1 bg-white dark:bg-slate-300',
        ].join(' ')}
      />
    </button>
  )
}

function getFallbackBannerMessage(reason: MapResolutionReason): string {
  switch (reason) {
    case 'leaflet-selected':
      return 'OpenStreetMap (Leaflet) active — Google Maps disabled for SuperAdmin & Users'
    case 'missing-api-key':
      return 'Google Maps API key not set by admin — OpenStreetMap (Leaflet) active automatically'
    case 'unverified-api-key':
      return 'Google Maps API key awaiting frontend test — OpenStreetMap (Leaflet) active automatically'
    case 'google-error':
      return 'Google Maps test or runtime error — OpenStreetMap (Leaflet) active automatically'
    default:
      return 'OpenStreetMap (Leaflet) active'
  }
}

function getEngineSummaryLabel(engine: ActiveMapProvider): string {
  return engine === 'google'
    ? 'Google API Key Active (Leaflet OFF)'
    : 'OpenStreetMap (Leaflet) Active (Google Maps OFF)'
}

function getOpenStreetMapStatusLabel(isLeafletActive: boolean): string {
  return isLeafletActive
    ? 'Active Everywhere (SuperAdmin + User)'
    : 'Inactive (Google Maps Running)'
}

/** SuperAdmin System Configuration view aligned with SuperAdminPortalShell and global CSS tokens. */
export function SuperAdminConfigurationView() {
  const notify = useNotify()
  const baseId = useId()
  const tabRefs = useRef<Partial<Record<ConfigSubTab, HTMLButtonElement | null>>>({})
  const mapConfig = useMapProviderConfig()

  const [hasMounted, setHasMounted] = useState(false)
  const [activeTab, setActiveTab] = useState<ConfigSubTab>('map')

  const [mapsApiKeyDraft, setMapsApiKeyDraft] = useState('')
  const [showApiKey, setShowApiKey] = useState(false)
  const [isVerifyingKey, setIsVerifyingKey] = useState(false)
  const [isSavingMap, setIsSavingMap] = useState(false)
  const [saveFeedback, setSaveFeedback] = useState<string | null>(null)

  const [googleOauthEnforced, setGoogleOauthEnforced] = useState(true)
  const [pairingTtl, setPairingTtl] = useState<PairingTtl>('15m')
  const [hardware2faEnabled, setHardware2faEnabled] = useState(true)

  useEffect(() => {
    setHasMounted(true)
    void syncMapProviderConfigFromServer('SUPERADMIN')
  }, [])

  useEffect(() => {
    setMapsApiKeyDraft(mapConfig.customApiKey)
  }, [mapConfig.customApiKey])

  const resolution = resolveActiveMapEngine(mapConfig)
  const isGoogleActive = hasMounted && resolution.engine === 'google'
  const isLeafletActive = !isGoogleActive

  const handleTabKeyDown = (e: React.KeyboardEvent<HTMLButtonElement>, index: number) => {
    let nextIndex: number | null = null
    if (e.key === 'ArrowRight') nextIndex = (index + 1) % SUB_TABS.length
    else if (e.key === 'ArrowLeft') nextIndex = (index - 1 + SUB_TABS.length) % SUB_TABS.length
    else if (e.key === 'Home') nextIndex = 0
    else if (e.key === 'End') nextIndex = SUB_TABS.length - 1

    if (nextIndex === null) return
    e.preventDefault()
    const target = SUB_TABS[nextIndex]
    setActiveTab(target.id)
    tabRefs.current[target.id]?.focus()
  }

  const runGoogleKeyFrontendTest = async (trimmedKey: string) => {
    const formatCheck = validateGoogleMapsApiKeyFormat(trimmedKey)
    if (!formatCheck.valid) {
      const errorMessage =
        formatCheck.reason ??
        'Invalid Google Maps API key. Request blocked before reaching Google Maps.'
      const updated = updateMapProviderConfig({
        activeProvider: 'leaflet',
        customApiKey: '',
        googleKeyStatus: 'error',
        googleStatusMessage: errorMessage,
        googleRuntimeError: errorMessage,
      })
      return { ok: false as const, updated, message: errorMessage }
    }

    const result = await verifyGoogleMapsApiKey(trimmedKey)
    if (result.ok) {
      const saved = await saveMapProviderConfigToServer({
        activeProvider: 'google',
        customApiKey: trimmedKey,
        googleKeyStatus: 'verified',
        googleStatusMessage: 'Google API key verified and active.',
        googleRuntimeError: null,
      })
      return { ok: true as const, updated: saved, message: 'Google API key verified and active.' }
    }

    const updated = await saveMapProviderConfigToServer({
      activeProvider: 'leaflet',
      customApiKey: trimmedKey,
      googleKeyStatus: 'error',
      googleStatusMessage: result.message,
      googleRuntimeError: result.message,
    }).catch(() =>
      updateMapProviderConfig({
        activeProvider: 'leaflet',
        customApiKey: trimmedKey,
        googleKeyStatus: 'error',
        googleStatusMessage: result.message,
        googleRuntimeError: result.message,
      }),
    )
    return { ok: false as const, updated, message: result.message }
  }

  const handleToggleGoogleMaps = async (next: boolean) => {
    setSaveFeedback(null)
    if (!next) {
      activateLeafletProvider()
      try {
        await saveMapProviderConfigToServer({ activeProvider: 'leaflet' })
      } catch (err) {
        notify.error(
          'Unable to update map config',
          err instanceof Error ? err.message : 'Server rejected map configuration update.',
        )
        return
      }
      notify.info(
        'OpenStreetMap (Leaflet) active',
        'Google Maps turned OFF — Leaflet is now active for SuperAdmin and Users.',
        { tone: 'superadmin' },
      )
      return
    }

    const trimmed = mapsApiKeyDraft.trim()
    if (!trimmed) {
      activateLeafletProvider()
      notify.error(
        'Google API key required',
        'Enter a Google Maps API key first. OpenStreetMap (Leaflet) remains active.',
      )
      return
    }

    const alreadyVerified =
      trimmed === mapConfig.customApiKey &&
      mapConfig.googleKeyStatus === 'verified' &&
      !mapConfig.googleRuntimeError

    if (alreadyVerified) {
      activateVerifiedGoogleProvider(trimmed, 'Google API key verified and active.')
      try {
        await saveMapProviderConfigToServer({
          activeProvider: 'google',
          customApiKey: trimmed,
          googleKeyStatus: 'verified',
          googleStatusMessage: 'Google API key verified and active.',
          googleRuntimeError: null,
        })
      } catch (err) {
        activateLeafletProvider()
        notify.error(
          'Unable to enable Google Maps',
          err instanceof Error ? err.message : 'Server rejected map configuration update.',
        )
        return
      }
      notify.success(
        'Google API Key Active',
        'Google Maps enabled across SuperAdmin and User Locate Device (Leaflet OFF).',
        { tone: 'superadmin' },
      )
      return
    }

    setIsVerifyingKey(true)
    try {
      const outcome = await runGoogleKeyFrontendTest(trimmed)
      if (outcome.ok) {
        notify.success(
          'Google API Key Active',
          'Frontend key test passed. Google Maps is active and Leaflet is OFF.',
          { tone: 'superadmin' },
        )
      } else {
        notify.error(
          'Google API key test failed',
          `${outcome.message} OpenStreetMap (Leaflet) remains active.`,
        )
      }
    } finally {
      setIsVerifyingKey(false)
    }
  }

  const handleToggleOpenStreetMap = async (next: boolean) => {
    setSaveFeedback(null)
    if (next) {
      activateLeafletProvider()
      try {
        await saveMapProviderConfigToServer({ activeProvider: 'leaflet' })
      } catch (err) {
        notify.error(
          'Unable to update map config',
          err instanceof Error ? err.message : 'Server rejected map configuration update.',
        )
        return
      }
      notify.info(
        'OpenStreetMap (Leaflet) active',
        'Leaflet is now active across SuperAdmin and User portals (Google Maps OFF).',
        { tone: 'superadmin' },
      )
      return
    }

    const trimmed = mapsApiKeyDraft.trim()
    if (!trimmed) {
      activateLeafletProvider()
      notify.info(
        'Google API key not set',
        'Enter and test a Google Maps API key before turning off OpenStreetMap (Leaflet).',
        { tone: 'superadmin' },
      )
      return
    }

    await handleToggleGoogleMaps(true)
  }

  const handleVerifyApiKey = async () => {
    const trimmed = mapsApiKeyDraft.trim()
    if (!trimmed) {
      updateMapProviderConfig({
        activeProvider: 'leaflet',
        customApiKey: '',
        googleKeyStatus: 'unverified',
        googleStatusMessage:
          'No Google Maps API key entered — OpenStreetMap (Leaflet) active.',
        googleRuntimeError: null,
      })
      notify.error(
        'API key missing',
        'Enter a Google Maps API key in the frontend field to test it.',
      )
      return
    }

    setIsVerifyingKey(true)
    setSaveFeedback(null)
    try {
      const outcome = await runGoogleKeyFrontendTest(trimmed)
      if (outcome.ok) {
        notify.success(
          'Google API Key Active',
          'Frontend test passed. Google Maps enabled across SuperAdmin & User (Leaflet OFF).',
          { tone: 'superadmin' },
        )
      } else {
        notify.error(
          'Google API key test failed',
          `${outcome.message} OpenStreetMap (Leaflet) stays active.`,
        )
      }
    } finally {
      setIsVerifyingKey(false)
    }
  }

  const handleResetMapDefaults = async () => {
    resetMapProviderConfig()
    try {
      await saveMapProviderConfigToServer({ reset: true })
    } catch (err) {
      notify.error(
        'Reset failed',
        err instanceof Error ? err.message : 'Server rejected map configuration reset.',
      )
      return
    }
    setMapsApiKeyDraft('')
    setShowApiKey(false)
    setSaveFeedback(null)
    notify.info(
      'Defaults restored',
      'Reset to OpenStreetMap (Leaflet) active across SuperAdmin and Users.',
      { tone: 'superadmin' },
    )
  }

  const handleSaveMapConfig = async () => {
    const trimmed = mapsApiKeyDraft.trim()
    setIsSavingMap(true)
    setSaveFeedback(null)
    try {
      let updated = mapConfig
      if (!trimmed) {
        updated = await saveMapProviderConfigToServer({
          activeProvider: 'leaflet',
          customApiKey: '',
          googleKeyStatus: 'unverified',
          googleStatusMessage:
            'No API key configured — OpenStreetMap (Leaflet) active.',
          googleRuntimeError: null,
        })
      } else {
        const needsVerification =
          trimmed !== mapConfig.customApiKey || mapConfig.googleKeyStatus !== 'verified'
        if (needsVerification) {
          const outcome = await runGoogleKeyFrontendTest(trimmed)
          updated = outcome.updated
          if (!outcome.ok) {
            setSaveFeedback(`OpenStreetMap (Leaflet) remains active · ${outcome.message}`)
            notify.error(
              'Invalid Google API key',
              `${outcome.message} OpenStreetMap (Leaflet) stays active.`,
            )
            return
          }
        }
      }

      const nextResolution = resolveActiveMapEngine(updated)
      const engineLabel = getEngineSummaryLabel(nextResolution.engine)

      setSaveFeedback(`Configuration synchronized to CLUSTER: WEST-01 · ${engineLabel}`)
      notify.success('Map configuration saved', engineLabel, {
        tone: 'superadmin',
      })
    } finally {
      setIsSavingMap(false)
    }
  }

  const keyInputId = `${baseId}-maps-api-key`
  const openStreetMapStatusLabel = getOpenStreetMapStatusLabel(isLeafletActive)

  return (
    <div className="w-full space-y-6">
      {/* Page Header */}
      <div className="flex flex-col justify-between gap-4 md:flex-row md:items-end">
        <div>
          <p className="font-mono text-xs font-bold uppercase tracking-wider text-amber-600 dark:text-sovereign-gold">
            System Governance
          </p>
          <h1 className="mt-0.5 font-bold tracking-tight text-slate-900 dark:text-white text-[clamp(1.75rem,2.4cqi+1rem,2.25rem)]">
            System Configuration
          </h1>
          <p className="mt-1 text-base text-slate-500 dark:text-slate-400">
            Manage mapping providers, authentication gateways, and extensible system modules.
          </p>
        </div>

        <div className="self-start rounded-lg border border-slate-200 bg-white px-3 py-1.5 font-mono text-xs font-medium text-slate-600 dark:border-slate-800/90 dark:bg-[#0D131F] dark:text-slate-400 md:self-auto">
          CONFIG_REV:{' '}
          <span className="font-semibold text-amber-700 dark:text-sovereign-gold">
            v4.12.0-SOVEREIGN
          </span>
        </div>
      </div>

      {/* 3-Sub-Tab Navigation Bar */}
      <div
        role="tablist"
        aria-label="Configuration Sub-Tabs"
        className="flex items-center gap-2 overflow-x-auto border-b border-slate-200 dark:border-slate-800/80"
      >
        {SUB_TABS.map((tab, index) => {
          const Icon = tab.icon
          const isSelected = activeTab === tab.id
          return (
            <button
              key={tab.id}
              ref={(el) => {
                tabRefs.current[tab.id] = el
              }}
              id={`${baseId}-tab-${tab.id}`}
              type="button"
              role="tab"
              aria-selected={isSelected}
              aria-controls={`${baseId}-panel-${tab.id}`}
              tabIndex={isSelected ? 0 : -1}
              onClick={() => setActiveTab(tab.id)}
              onKeyDown={(e) => handleTabKeyDown(e, index)}
              className={[
                'relative flex shrink-0 cursor-pointer items-center gap-2 whitespace-nowrap border-b-2 px-4 py-3 font-mono text-xs font-semibold uppercase tracking-wider transition-colors duration-150 focus:outline-none focus-visible:ring-2 focus-visible:ring-sovereign-gold',
                isSelected
                  ? 'border-sovereign-gold text-amber-700 dark:text-sovereign-gold'
                  : 'border-transparent text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-100',
              ].join(' ')}
            >
              <Icon className="h-4 w-4 shrink-0" />
              <span>{tab.label}</span>
            </button>
          )
        })}
      </div>

      {/* SUB-TAB 1: MAP CONFIG */}
      <div
        id={`${baseId}-panel-map`}
        role="tabpanel"
        aria-labelledby={`${baseId}-tab-map`}
        hidden={activeTab !== 'map'}
      >
        <div className="space-y-5">
          {hasMounted && isLeafletActive ? (
            <div
              role="status"
              className="flex items-center gap-3 rounded-xl border border-amber-300/80 bg-amber-50 px-4 py-3 text-sm font-medium text-amber-900 dark:border-sovereign-gold/40 dark:bg-amber-500/10 dark:text-sovereign-gold"
            >
              <AlertTriangle className="h-4 w-4 shrink-0" />
              <span>{getFallbackBannerMessage(resolution.reason)}</span>
            </div>
          ) : null}

          <div className="grid grid-cols-1 gap-5">
            {/* Card 1: Google Maps API */}
            <section className="flex flex-col justify-between rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800/90 dark:bg-[#0D131F]">
              <div className="flex items-start justify-between gap-4 border-b border-slate-100 pb-4 dark:border-slate-800">
                <div className="flex items-center gap-3">
                  <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-amber-500/30 bg-amber-500/10 text-amber-700 dark:text-sovereign-gold">
                    <Globe className="h-5 w-5" />
                  </span>
                  <div className="flex flex-wrap items-center gap-2">
                    <h2 className="text-base font-bold text-slate-900 dark:text-white">
                      Google Maps API
                    </h2>
                    {hasMounted ? (
                      <span
                        className={[
                          'rounded border px-2 py-0.5 font-mono text-[0.6875rem] font-semibold uppercase',
                          isGoogleActive
                            ? 'border-emerald-500/40 bg-emerald-500/10 text-emerald-700 dark:text-emerald-400'
                            : 'border-slate-200 bg-slate-50 text-slate-600 dark:border-slate-800 dark:bg-[#070B12] dark:text-slate-300',
                        ].join(' ')}
                      >
                        {isGoogleActive ? 'Google API Key Active' : 'Inactive'}
                      </span>
                    ) : null}
                  </div>
                </div>

                <ConfigSwitch
                  checked={isGoogleActive}
                  label="Toggle Google Maps API"
                  onChange={(next) => void handleToggleGoogleMaps(next)}
                />
              </div>

              <div className="mt-5">
                <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
                  <label
                    htmlFor={keyInputId}
                    className="font-mono text-xs font-semibold uppercase tracking-wider text-slate-600 dark:text-slate-400"
                  >
                    Maps API Key (Frontend Input)
                  </label>
                  <span className="font-mono text-[0.6875rem] text-slate-500 dark:text-slate-400">
                    {isGoogleActive
                      ? 'Verified & running on SuperAdmin + User'
                      : 'Enter & test key to activate Google Maps'}
                  </span>
                </div>

                <div className="flex flex-col gap-2.5 sm:flex-row">
                  <div className="relative flex-1">
                    <input
                      id={keyInputId}
                      type={showApiKey ? 'text' : 'password'}
                      disabled={isVerifyingKey || isSavingMap}
                      value={mapsApiKeyDraft}
                      onChange={(e) => {
                        setMapsApiKeyDraft(e.target.value)
                        setSaveFeedback(null)
                      }}
                      placeholder="Enter Google Maps JavaScript API key"
                      className="w-full rounded-lg border border-slate-200 bg-slate-50 py-2.5 pl-3.5 pr-10 font-mono text-sm text-slate-900 placeholder:text-slate-400 focus:border-sovereign-gold focus:outline-none dark:border-slate-800 dark:bg-[#070B12] dark:text-white"
                    />
                    <button
                      type="button"
                      aria-label={showApiKey ? 'Hide API key' : 'Show API key'}
                      onClick={() => setShowApiKey((prev) => !prev)}
                      className="absolute inset-y-0 right-0 flex cursor-pointer items-center px-3 text-slate-400 transition-colors hover:text-amber-600 dark:hover:text-sovereign-gold"
                    >
                      {showApiKey ? (
                        <EyeOff className="h-4 w-4" />
                      ) : (
                        <Eye className="h-4 w-4" />
                      )}
                    </button>
                  </div>

                  <button
                    type="button"
                    disabled={isVerifyingKey || isSavingMap}
                    onClick={() => void handleVerifyApiKey()}
                    className="cursor-pointer whitespace-nowrap rounded-lg border border-amber-500/40 bg-amber-500/10 px-4 py-2.5 font-mono text-xs font-bold uppercase tracking-wider text-amber-700 transition-colors hover:bg-amber-500/20 disabled:cursor-not-allowed disabled:opacity-60 dark:text-sovereign-gold"
                  >
                    {isVerifyingKey ? 'Testing Key…' : 'Test & Activate Key'}
                  </button>
                </div>

                {mapConfig.googleStatusMessage ? (
                  <p
                    role="status"
                    className={[
                      'mt-2 font-mono text-xs',
                      mapConfig.googleKeyStatus === 'error'
                        ? 'text-rose-600 dark:text-rose-400'
                        : 'text-emerald-700 dark:text-emerald-400',
                    ].join(' ')}
                  >
                    {mapConfig.googleStatusMessage}
                  </p>
                ) : null}
              </div>
            </section>

            {/* Card 2: OpenStreetMap (Leaflet) */}
            <section className="flex flex-col justify-between rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800/90 dark:bg-[#0D131F]">
              <div className="flex items-start justify-between gap-4 border-b border-slate-100 pb-4 dark:border-slate-800">
                <div className="flex items-center gap-3">
                  <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-slate-200 bg-slate-50 text-amber-700 dark:border-slate-800 dark:bg-[#070B12] dark:text-sovereign-gold">
                    <Layers className="h-5 w-5" />
                  </span>
                  <div className="flex flex-wrap items-center gap-2">
                    <h2 className="text-base font-bold text-slate-900 dark:text-white">
                      OpenStreetMap
                    </h2>
                    <span className="rounded border border-amber-500/30 bg-amber-500/10 px-2 py-0.5 font-mono text-[0.6875rem] font-semibold uppercase text-amber-700 dark:text-sovereign-gold">
                      FREE &amp; OPEN SOURCE
                    </span>
                  </div>
                </div>

                <ConfigSwitch
                  checked={isLeafletActive}
                  label="Toggle OpenStreetMap Leaflet"
                  onChange={(next) => void handleToggleOpenStreetMap(next)}
                />
              </div>

              <div className="mt-4 space-y-3">
                <p className="text-sm text-slate-600 dark:text-slate-400">
                  Active automatically when Google Maps API key is not set by admin or fails frontend verification.
                </p>
                <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-slate-200 bg-slate-50 px-3.5 py-2.5 dark:border-slate-800 dark:bg-[#070B12]">
                  <span className="font-mono text-xs font-semibold uppercase tracking-wider text-amber-700 dark:text-sovereign-gold">
                    Leaflet Status: {openStreetMapStatusLabel}
                  </span>
                  <span className="font-mono text-xs text-slate-500 dark:text-slate-400">
                    No API key or test required • tile.openstreetmap.org
                  </span>
                </div>
              </div>
            </section>
          </div>

          {/* Footer Action Bar */}
          <div className="flex flex-col items-center justify-between gap-4 border-t border-slate-200 pt-4 dark:border-slate-800/80 sm:flex-row">
            <span
              role="status"
              aria-live="polite"
              className="min-h-4 font-mono text-xs font-medium text-amber-700 dark:text-sovereign-gold"
            >
              {saveFeedback ?? ''}
            </span>

            <div className="flex w-full items-center justify-end gap-3 sm:w-auto">
              <button
                type="button"
                disabled={isVerifyingKey || isSavingMap}
                onClick={handleResetMapDefaults}
                className="cursor-pointer rounded-lg border border-slate-200 bg-white px-4 py-2.5 font-mono text-xs font-semibold uppercase tracking-wider text-slate-700 transition-colors hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-60 dark:border-slate-800 dark:bg-[#0D131F] dark:text-slate-300 dark:hover:bg-slate-800"
              >
                Reset to Defaults
              </button>
              <button
                type="button"
                disabled={isVerifyingKey || isSavingMap}
                onClick={() => void handleSaveMapConfig()}
                className="cursor-pointer rounded-lg bg-sovereign-gold px-5 py-2.5 font-mono text-xs font-bold uppercase tracking-wider text-slate-950 shadow-xs transition-colors hover:bg-[#fbbf24] disabled:cursor-not-allowed disabled:opacity-60"
              >
                {isSavingMap ? 'Saving…' : 'Save Map Configuration'}
              </button>
            </div>
          </div>
        </div>
      </div>


      {/* SUB-TAB 3: EMPTY CONFIG */}
      <div
        id={`${baseId}-panel-empty`}
        role="tabpanel"
        aria-labelledby={`${baseId}-tab-empty`}
        hidden={activeTab !== 'empty'}
      >
        <div className="flex flex-col items-center justify-center rounded-xl border-2 border-dashed border-slate-300 bg-white/70 p-12 text-center dark:border-slate-800 dark:bg-[#0D131F]/60">
          <div className="mb-4 flex h-14 w-14 items-center justify-center rounded-full border border-slate-200 bg-slate-50 text-amber-600 dark:border-slate-800 dark:bg-[#070B12] dark:text-sovereign-gold">
            <SlidersHorizontal className="h-6 w-6" />
          </div>
          <h2 className="text-base font-bold text-slate-900 dark:text-white">
            Reserved Configuration Slot
          </h2>
          <p className="mt-2 max-w-md text-sm text-slate-500 dark:text-slate-400">
            This sub-tab is intentionally left empty and will be named and configured with upcoming requirements.
          </p>
        </div>
      </div>
    </div>
  )
}
