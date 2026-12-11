import assert from 'node:assert/strict'
import { afterEach, beforeEach, describe, test } from 'node:test'
import {
  DEFAULT_MAP_PROVIDER_CONFIG,
  MAP_CONFIG_STORAGE_KEY,
  activateLeafletProvider,
  activateVerifiedGoogleProvider,
  readMapProviderConfig,
  reportGoogleMapsRuntimeError,
  resetMapProviderConfig,
  resetMapProviderStoreForTests,
  resolveActiveMapEngine,
  subscribeMapProviderConfig,
  updateMapProviderConfig,
  type MapProviderConfig,
} from './map-provider-config'

const REALISTIC_SYNTHETIC_KEY = 'AIzaSyD4k9mQp2Lx8NvR7wYz3JcB6tFhG1sK0uE'

function installMockBrowserGlobals() {
  const storageMap = new Map<string, string>()
  const windowListeners = new Map<string, Set<(event: unknown) => void>>()

  const mockLocalStorage = {
    getItem: (key: string) => storageMap.get(key) ?? null,
    setItem: (key: string, value: string) => {
      storageMap.set(key, String(value))
    },
    removeItem: (key: string) => {
      storageMap.delete(key)
    },
    clear: () => {
      storageMap.clear()
    },
  }

  const mockWindow = {
    localStorage: mockLocalStorage,
    addEventListener: (type: string, handler: (event: unknown) => void) => {
      const set = windowListeners.get(type) ?? new Set()
      set.add(handler)
      windowListeners.set(type, set)
    },
    removeEventListener: (type: string, handler: (event: unknown) => void) => {
      windowListeners.get(type)?.delete(handler)
    },
    dispatchStorageEvent: (key: string, newValue: string | null) => {
      windowListeners.get('storage')?.forEach((handler) => {
        handler({ key, newValue })
      })
    },
  }

  Object.defineProperty(globalThis, 'window', {
    value: mockWindow,
    configurable: true,
    writable: true,
  })

  return { storageMap, mockWindow }
}

function uninstallMockBrowserGlobals() {
  Reflect.deleteProperty(globalThis, 'window')
}

describe('resolveActiveMapEngine (mutually exclusive frontend-key model)', () => {
  test('activates Leaflet by default when admin has not set a frontend Google API key', () => {
    const result = resolveActiveMapEngine(DEFAULT_MAP_PROVIDER_CONFIG)
    assert.equal(result.engine, 'leaflet')
    assert.equal(result.reason, 'leaflet-selected')
  })

  test('activates Google Maps ONLY when activeProvider is google, frontend key is set, verified, and error-free', () => {
    const config: MapProviderConfig = {
      ...DEFAULT_MAP_PROVIDER_CONFIG,
      activeProvider: 'google',
      customApiKey: REALISTIC_SYNTHETIC_KEY,
      googleKeyStatus: 'verified',
      googleRuntimeError: null,
    }
    const result = resolveActiveMapEngine(config)
    assert.equal(result.engine, 'google')
    assert.equal(result.reason, 'google-active')
    assert.equal(result.effectiveApiKey, REALISTIC_SYNTHETIC_KEY)
  })

  test('falls back to Leaflet when activeProvider is google but frontend key is missing, unverified, or errored', () => {
    assert.equal(
      resolveActiveMapEngine({
        ...DEFAULT_MAP_PROVIDER_CONFIG,
        activeProvider: 'google',
        customApiKey: '',
      }).engine,
      'leaflet',
    )

    assert.equal(
      resolveActiveMapEngine({
        ...DEFAULT_MAP_PROVIDER_CONFIG,
        activeProvider: 'google',
        customApiKey: 'unverified-key',
        googleKeyStatus: 'unverified',
      }).engine,
      'leaflet',
    )

    assert.equal(
      resolveActiveMapEngine({
        ...DEFAULT_MAP_PROVIDER_CONFIG,
        activeProvider: 'google',
        customApiKey: 'bad-key',
        googleKeyStatus: 'error',
      }).engine,
      'leaflet',
    )

    assert.equal(
      resolveActiveMapEngine({
        ...DEFAULT_MAP_PROVIDER_CONFIG,
        activeProvider: 'google',
        customApiKey: 'AIzaSyAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA',
        googleKeyStatus: 'verified',
      }).engine,
      'leaflet',
    )
  })
})

describe('map-provider-config store & SuperAdmin -> User mutually exclusive sync', () => {
  let browserEnv: ReturnType<typeof installMockBrowserGlobals>

  beforeEach(() => {
    resetMapProviderStoreForTests()
    browserEnv = installMockBrowserGlobals()
  })

  afterEach(() => {
    resetMapProviderStoreForTests()
    uninstallMockBrowserGlobals()
  })

  test('activating verified Google Maps disables Leaflet and switching to Leaflet disables Google Maps across portals', () => {
    const observedEngines: string[] = []
    const unsubscribe = subscribeMapProviderConfig(() => {
      observedEngines.push(resolveActiveMapEngine(readMapProviderConfig()).engine)
    })

    activateVerifiedGoogleProvider(REALISTIC_SYNTHETIC_KEY)
    assert.equal(readMapProviderConfig().activeProvider, 'google')
    assert.equal(resolveActiveMapEngine(readMapProviderConfig()).engine, 'google')

    activateLeafletProvider()
    assert.equal(readMapProviderConfig().activeProvider, 'leaflet')
    assert.equal(resolveActiveMapEngine(readMapProviderConfig()).engine, 'leaflet')

    assert.deepEqual(observedEngines, ['google', 'leaflet'])
    assert.equal(browserEnv.storageMap.get(MAP_CONFIG_STORAGE_KEY), undefined)

    unsubscribe()
  })

  test('runtime Google Maps error switches activeProvider back to leaflet automatically', () => {
    activateVerifiedGoogleProvider(REALISTIC_SYNTHETIC_KEY)
    assert.equal(resolveActiveMapEngine(readMapProviderConfig()).engine, 'google')

    reportGoogleMapsRuntimeError('Google Maps API key authentication failed')
    assert.equal(readMapProviderConfig().activeProvider, 'leaflet')
    assert.equal(readMapProviderConfig().googleKeyStatus, 'error')
    assert.equal(resolveActiveMapEngine(readMapProviderConfig()).engine, 'leaflet')

    resetMapProviderConfig()
    assert.equal(readMapProviderConfig().activeProvider, 'leaflet')
    assert.equal(readMapProviderConfig().customApiKey, '')
  })

  test('cross-tab storage event updates another portal tab immediately', () => {
    let seenEngine = resolveActiveMapEngine(readMapProviderConfig()).engine
    assert.equal(seenEngine, 'leaflet')

    const unsubscribe = subscribeMapProviderConfig(() => {
      seenEngine = resolveActiveMapEngine(readMapProviderConfig()).engine
    })

    const remotePayload: MapProviderConfig = {
      ...DEFAULT_MAP_PROVIDER_CONFIG,
      activeProvider: 'google',
      customApiKey: REALISTIC_SYNTHETIC_KEY,
      googleKeyStatus: 'verified',
      updatedAt: Date.now(),
    }

    browserEnv.mockWindow.dispatchStorageEvent(
      MAP_CONFIG_STORAGE_KEY,
      JSON.stringify(remotePayload),
    )
    assert.equal(seenEngine, 'google')

    updateMapProviderConfig({ activeProvider: 'leaflet' })
    assert.equal(seenEngine, 'leaflet')

    unsubscribe()
  })
})
