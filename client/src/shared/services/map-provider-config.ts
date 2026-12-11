'use client'

import { useSyncExternalStore } from 'react'
import { API_ENDPOINTS } from '@/shared/constants/api-urls'
import { httpClient } from './http-client'
import { validateGoogleMapsApiKeyFormat } from './google-maps-api'
import { broadcastTabEvent, subscribeTabEvents } from './tab-sync-channel'

export type ActiveMapProvider = 'google' | 'leaflet'
export type GoogleKeyVerificationStatus = 'unverified' | 'verified' | 'error'

export type MapResolutionReason =
  | 'google-active'
  | 'leaflet-selected'
  | 'missing-api-key'
  | 'unverified-api-key'
  | 'google-error'

export interface MapProviderConfig {
  /** Only one map provider can be active at a time across SuperAdmin and User portals. */
  activeProvider: ActiveMapProvider
  /** Google Maps JavaScript API key fed from the SuperAdmin frontend Configuration UI. */
  customApiKey: string
  /** Verification state of the frontend-supplied Google Maps key. */
  googleKeyStatus: GoogleKeyVerificationStatus
  /** Human-readable verification or error feedback. */
  googleStatusMessage: string | null
  /** Runtime error reported while loading or rendering Google Maps. */
  googleRuntimeError: string | null
  /** Timestamp (ms) of last config update. */
  updatedAt: number
}

export interface MapEngineResolution {
  engine: ActiveMapProvider
  effectiveApiKey: string
  reason: MapResolutionReason
}

export const MAP_CONFIG_STORAGE_KEY = 'zf-map-provider-config-v1'

export const DEFAULT_MAP_PROVIDER_CONFIG: Readonly<MapProviderConfig> = Object.freeze({
  activeProvider: 'leaflet',
  customApiKey: '',
  googleKeyStatus: 'unverified',
  googleStatusMessage: null,
  googleRuntimeError: null,
  updatedAt: 0,
})

let currentSnapshot: MapProviderConfig = DEFAULT_MAP_PROVIDER_CONFIG
let initialized = false
let serverSyncPromise: Promise<MapProviderConfig> | null = null
const subscribers = new Set<() => void>()

function normalizeConfig(raw: unknown): MapProviderConfig {
  if (!raw || typeof raw !== 'object') {
    return DEFAULT_MAP_PROVIDER_CONFIG
  }

  const candidate = raw as Partial<MapProviderConfig>
  const status: GoogleKeyVerificationStatus =
    candidate.googleKeyStatus === 'verified' ||
    candidate.googleKeyStatus === 'error' ||
    candidate.googleKeyStatus === 'unverified'
      ? candidate.googleKeyStatus
      : 'unverified'

  const activeProvider: ActiveMapProvider =
    candidate.activeProvider === 'google' ? 'google' : 'leaflet'

  return {
    activeProvider,
    customApiKey:
      typeof candidate.customApiKey === 'string' ? candidate.customApiKey.trim() : '',
    googleKeyStatus: status,
    googleStatusMessage:
      typeof candidate.googleStatusMessage === 'string'
        ? candidate.googleStatusMessage
        : null,
    googleRuntimeError:
      typeof candidate.googleRuntimeError === 'string'
        ? candidate.googleRuntimeError
        : null,
    updatedAt:
      typeof candidate.updatedAt === 'number' && Number.isFinite(candidate.updatedAt)
        ? candidate.updatedAt
        : 0,
  }
}

function readFromStorage(): MapProviderConfig {
  return currentSnapshot
}

function writeToStorage(_config: MapProviderConfig): void {
  // Persisted on the Django server (SystemMapConfiguration); do not trust client localStorage.
  if (typeof window !== 'undefined') {
    try {
      window.localStorage?.removeItem?.(MAP_CONFIG_STORAGE_KEY)
    } catch {
      // Ignore storage cleanup errors
    }
  }
}

function configsEqual(a: MapProviderConfig, b: MapProviderConfig): boolean {
  return (
    a.activeProvider === b.activeProvider &&
    a.customApiKey === b.customApiKey &&
    a.googleKeyStatus === b.googleKeyStatus &&
    a.googleStatusMessage === b.googleStatusMessage &&
    a.googleRuntimeError === b.googleRuntimeError &&
    a.updatedAt === b.updatedAt
  )
}

function notifySubscribers(): void {
  subscribers.forEach((listener) => {
    try {
      listener()
    } catch {
      // Keep remaining subscribers healthy
    }
  })
}

function applyIncomingSnapshot(next: MapProviderConfig): void {
  if (configsEqual(currentSnapshot, next)) return
  currentSnapshot = next
  notifySubscribers()
}

function ensureInitialized(): void {
  if (initialized || typeof window === 'undefined') return
  initialized = true
  currentSnapshot = readFromStorage()

  subscribeTabEvents((event, meta) => {
    if (event.type === 'map.config_changed' && meta.isRemote) {
      applyIncomingSnapshot(normalizeConfig(event.config))
    }
  })

  window.addEventListener('storage', (event) => {
    if (event.key !== MAP_CONFIG_STORAGE_KEY) return
    if (!event.newValue) {
      applyIncomingSnapshot(DEFAULT_MAP_PROVIDER_CONFIG)
      return
    }
    try {
      applyIncomingSnapshot(normalizeConfig(JSON.parse(event.newValue)))
    } catch {
      // Ignore malformed storage values
    }
  })
}

/**
 * Resolves the single active map engine across SuperAdmin and User Locate Device views.
 * Google Maps runs ONLY when explicitly active, fed a frontend key, verified, and error-free;
 * otherwise OpenStreetMap (Leaflet) is active automatically.
 */
export function resolveActiveMapEngine(config: MapProviderConfig): MapEngineResolution {
  const apiKey = config.customApiKey.trim()

  if (config.activeProvider === 'leaflet') {
    return {
      engine: 'leaflet',
      effectiveApiKey: '',
      reason: 'leaflet-selected',
    }
  }

  if (!apiKey) {
    return {
      engine: 'leaflet',
      effectiveApiKey: '',
      reason: 'missing-api-key',
    }
  }

  if (config.googleRuntimeError || config.googleKeyStatus === 'error') {
    return {
      engine: 'leaflet',
      effectiveApiKey: apiKey,
      reason: 'google-error',
    }
  }

  if (!validateGoogleMapsApiKeyFormat(apiKey).valid) {
    return {
      engine: 'leaflet',
      effectiveApiKey: '',
      reason: 'google-error',
    }
  }

  if (config.googleKeyStatus !== 'verified') {
    return {
      engine: 'leaflet',
      effectiveApiKey: apiKey,
      reason: 'unverified-api-key',
    }
  }

  return {
    engine: 'google',
    effectiveApiKey: apiKey,
    reason: 'google-active',
  }
}

export function readMapProviderConfig(): MapProviderConfig {
  ensureInitialized()
  return currentSnapshot
}

export async function syncMapProviderConfigFromServer(
  role?: 'USER' | 'SUPERADMIN',
): Promise<MapProviderConfig> {
  ensureInitialized()
  if (typeof window === 'undefined' || typeof fetch !== 'function') {
    return currentSnapshot
  }
  if (serverSyncPromise) {
    return serverSyncPromise
  }

  const endpoint =
    role === 'SUPERADMIN' ? API_ENDPOINTS.saMapConfig : API_ENDPOINTS.mapConfig

  serverSyncPromise = httpClient
    .request<{ success: boolean; data?: Partial<MapProviderConfig> }>(endpoint, {
      method: 'GET',
      cache: 'no-store',
    })
    .then((response) => {
      if (response.success && response.data) {
        const next = normalizeConfig(response.data)
        applyIncomingSnapshot(next)
        broadcastTabEvent({ type: 'map.config_changed', config: next })
      }
      return currentSnapshot
    })
    .catch(() => currentSnapshot)
    .finally(() => {
      serverSyncPromise = null
    })

  return serverSyncPromise
}

export async function saveMapProviderConfigToServer(
  payload: Partial<MapProviderConfig> & { reset?: boolean },
): Promise<MapProviderConfig> {
  ensureInitialized()
  const response = await httpClient.request<{
    success: boolean
    data?: Partial<MapProviderConfig>
  }>(API_ENDPOINTS.saMapConfig, {
    method: 'PUT',
    body: JSON.stringify(payload),
  })
  if (response.success && response.data) {
    const next = normalizeConfig(response.data)
    applyIncomingSnapshot(next)
    broadcastTabEvent({ type: 'map.config_changed', config: next })
  }
  return currentSnapshot
}

export function updateMapProviderConfig(
  patch:
    | Partial<MapProviderConfig>
    | ((current: MapProviderConfig) => MapProviderConfig),
): MapProviderConfig {
  ensureInitialized()
  const base = currentSnapshot
  const rawNext =
    typeof patch === 'function'
      ? patch(base)
      : {
          ...base,
          ...patch,
        }
  const next: MapProviderConfig = normalizeConfig({
    ...rawNext,
    updatedAt: Date.now(),
  })

  if (!configsEqual(base, next)) {
    currentSnapshot = next
    writeToStorage(next)
    broadcastTabEvent({ type: 'map.config_changed', config: next })
    notifySubscribers()
  }

  return currentSnapshot
}

export function activateLeafletProvider(): MapProviderConfig {
  return updateMapProviderConfig((current) => ({
    ...current,
    activeProvider: 'leaflet',
  }))
}

export function activateVerifiedGoogleProvider(
  apiKey: string,
  message = 'Google API key is verified and active.',
): MapProviderConfig {
  return updateMapProviderConfig({
    activeProvider: 'google',
    customApiKey: apiKey.trim(),
    googleKeyStatus: 'verified',
    googleStatusMessage: message,
    googleRuntimeError: null,
  })
}

export function reportGoogleMapsRuntimeError(message: string): MapProviderConfig {
  const safeMessage = message.trim() || 'Google Maps failed to load.'
  const updated = updateMapProviderConfig((current) => {
    if (
      current.activeProvider === 'leaflet' &&
      current.googleRuntimeError === safeMessage &&
      current.googleKeyStatus === 'error'
    ) {
      return current
    }
    return {
      ...current,
      activeProvider: 'leaflet',
      googleKeyStatus: 'error',
      googleRuntimeError: safeMessage,
      googleStatusMessage: safeMessage,
    }
  })

  if (typeof window !== 'undefined' && typeof fetch === 'function') {
    void httpClient
      .request(API_ENDPOINTS.mapConfigReportError, {
        method: 'POST',
        body: JSON.stringify({ message: safeMessage }),
      })
      .catch(() => {})
  }

  return updated
}

export function resetMapProviderConfig(): MapProviderConfig {
  return updateMapProviderConfig({
    ...DEFAULT_MAP_PROVIDER_CONFIG,
    updatedAt: Date.now(),
  })
}

/** Test-only reset helper for isolated unit tests. */
export function resetMapProviderStoreForTests(): void {
  currentSnapshot = DEFAULT_MAP_PROVIDER_CONFIG
  initialized = false
  serverSyncPromise = null
  subscribers.clear()
}

export function subscribeMapProviderConfig(listener: () => void): () => void {
  ensureInitialized()
  subscribers.add(listener)
  return () => {
    subscribers.delete(listener)
  }
}

export function getMapProviderConfigSnapshot(): MapProviderConfig {
  ensureInitialized()
  return currentSnapshot
}

export function getMapProviderConfigServerSnapshot(): MapProviderConfig {
  return DEFAULT_MAP_PROVIDER_CONFIG
}

export function useMapProviderConfig(): MapProviderConfig {
  return useSyncExternalStore(
    subscribeMapProviderConfig,
    getMapProviderConfigSnapshot,
    getMapProviderConfigServerSnapshot,
  )
}
