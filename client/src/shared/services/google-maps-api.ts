/// <reference types="google.maps" />

export type GoogleMapsBundle = google.maps.MapsLibrary & google.maps.MarkerLibrary

let mapsLibraryPromise: Promise<GoogleMapsBundle> | null = null
let loadedApiKey: string | null = null
let authFailedMessage: string | null = null
let authHandlerRegistered = false
const authFailureListeners = new Set<(message: string) => void>()

declare global {
  interface Window {
    gm_authFailure?: () => void
  }
}

const GOOGLE_API_KEY_PREFIX = 'AIza'
const GOOGLE_API_KEY_TOTAL_LENGTH = 39
const GOOGLE_API_KEY_SUFFIX_PATTERN = /^[A-Za-z0-9_-]{35}$/
const DISALLOWED_POSTFIXES = [
  '0000',
  '1111',
  '1234',
  '4321',
  '9999',
  'aaaa',
  'xxxx',
  'test',
  'fake',
  'demo',
  'none',
  'null',
  '====',
]
const SUSPICIOUS_KEY_TOKENS = [
  'fake',
  'test',
  'dummy',
  'sample',
  'example',
  'placeholder',
  'yourkey',
  'your_api',
  'changeme',
  'qwerty',
  'asdfgh',
  'zxcvbn',
  'admin',
  'password',
  'zayrofinder',
  '123456',
  '654321',
  '000000',
  '111111',
  'aaaaaa',
  'xxxxxx',
]
const INJECTION_OR_CONTROL_PATTERN = /[\s<>"'`?;\\/&=%{}\[\]()]/

export type GoogleApiKeyValidationErrorCode =
  | 'missing'
  | 'injection'
  | 'prefix'
  | 'length'
  | 'postfix'
  | 'fake_pattern'
  | 'low_entropy'

export interface GoogleApiKeyValidationResult {
  valid: boolean
  reason?: string
  errorCode?: GoogleApiKeyValidationErrorCode
}

function shannonEntropy(value: string): number {
  const counts = new Map<string, number>()
  for (const ch of value) {
    counts.set(ch, (counts.get(ch) ?? 0) + 1)
  }
  let entropy = 0
  const len = value.length
  for (const count of counts.values()) {
    const p = count / len
    entropy -= p * Math.log2(p)
  }
  return entropy
}

function hasSequentialAlphanumericRun(value: string, minRun = 5): boolean {
  let asc = 1
  let desc = 1
  for (let i = 1; i < value.length; i += 1) {
    const prev = value.charCodeAt(i - 1)
    const curr = value.charCodeAt(i)
    const isAlnumPrev =
      (prev >= 48 && prev <= 57) || (prev >= 65 && prev <= 90) || (prev >= 97 && prev <= 122)
    const isAlnumCurr =
      (curr >= 48 && curr <= 57) || (curr >= 65 && curr <= 90) || (curr >= 97 && curr <= 122)
    if (isAlnumPrev && isAlnumCurr && curr - prev === 1) {
      asc += 1
      desc = 1
      if (asc >= minRun) return true
    } else if (isAlnumPrev && isAlnumCurr && prev - curr === 1) {
      desc += 1
      asc = 1
      if (desc >= minRun) return true
    } else {
      asc = 1
      desc = 1
    }
  }
  return false
}

/**
 * Validates Google Maps browser API key syntax, prefix, postfix, and entropy locally
 * so malformed, fake, or injection-style inputs never reach Google Maps or backend APIs.
 */
export function validateGoogleMapsApiKeyFormat(
  rawKey?: string,
): GoogleApiKeyValidationResult {
  const trimmed = (rawKey ?? '').trim()
  if (!trimmed) {
    return {
      valid: false,
      errorCode: 'missing',
      reason: 'Missing Google Maps API key. Enter and verify a key in System Configuration.',
    }
  }

  if (INJECTION_OR_CONTROL_PATTERN.test(trimmed)) {
    return {
      valid: false,
      errorCode: 'injection',
      reason:
        'Rejected API key: contains spaces or disallowed characters. Only valid Google Maps API key characters are permitted.',
    }
  }

  if (!trimmed.startsWith(GOOGLE_API_KEY_PREFIX)) {
    return {
      valid: false,
      errorCode: 'prefix',
      reason:
        'Invalid Google Maps API key format: key must begin with the standard "AIza" prefix.',
    }
  }

  if (trimmed.length !== GOOGLE_API_KEY_TOTAL_LENGTH) {
    return {
      valid: false,
      errorCode: 'length',
      reason: `Invalid Google Maps API key length (${trimmed.length} chars). Standard Google Maps API keys are 39 characters.`,
    }
  }

  const suffix = trimmed.slice(GOOGLE_API_KEY_PREFIX.length)
  if (!GOOGLE_API_KEY_SUFFIX_PATTERN.test(suffix)) {
    return {
      valid: false,
      errorCode: 'postfix',
      reason:
        'Invalid Google Maps API key characters: body and postfix may only contain letters, digits, "-" or "_".',
    }
  }

  const tail4 = suffix.slice(-4).toLowerCase()
  if (DISALLOWED_POSTFIXES.includes(tail4) || /(.)\1{3}$/.test(suffix)) {
    return {
      valid: false,
      errorCode: 'postfix',
      reason:
        'Rejected API key: suspicious or placeholder postfix detected. Request blocked before reaching Google Maps.',
    }
  }

  const lowerSuffix = suffix.toLowerCase()
  if (SUSPICIOUS_KEY_TOKENS.some((token) => lowerSuffix.includes(token))) {
    return {
      valid: false,
      errorCode: 'fake_pattern',
      reason:
        'Rejected API key: placeholder or synthetic pattern detected. Request blocked before reaching Google Maps.',
    }
  }

  if (
    /(.)\1{3,}/.test(suffix) ||
    /([A-Za-z0-9_-]{2,4})\1{2,}/.test(suffix) ||
    hasSequentialAlphanumericRun(suffix, 5)
  ) {
    return {
      valid: false,
      errorCode: 'fake_pattern',
      reason:
        'Rejected API key: repetitive or sequential fake-key pattern detected. Request blocked before reaching Google Maps.',
    }
  }

  const uniqueChars = new Set(suffix).size
  const classCount = [
    /[a-z]/.test(suffix),
    /[A-Z]/.test(suffix),
    /[0-9]/.test(suffix),
    /[_-]/.test(suffix),
  ].filter(Boolean).length

  if (uniqueChars < 14 || classCount < 2 || shannonEntropy(suffix) < 3.4) {
    return {
      valid: false,
      errorCode: 'low_entropy',
      reason:
        'Rejected API key: key entropy is too low and appears synthetically generated. Request blocked before reaching Google Maps.',
    }
  }

  return { valid: true }
}

export function getEffectiveGoogleMapsApiKey(customKey?: string): string {
  return (customKey ?? '').trim()
}

export function subscribeGoogleMapsAuthFailure(
  onFailure: (message: string) => void,
): () => void {
  if (authFailedMessage) {
    onFailure(authFailedMessage)
  }
  authFailureListeners.add(onFailure)
  return () => {
    authFailureListeners.delete(onFailure)
  }
}

function registerAuthFailureHandler(): void {
  if (typeof window === 'undefined' || authHandlerRegistered) return
  authHandlerRegistered = true
  const previous = window.gm_authFailure
  window.gm_authFailure = () => {
    const message =
      'Google Maps API key authentication failed or Maps JavaScript API is restricted.'
    authFailedMessage = message
    mapsLibraryPromise = null
    authFailureListeners.forEach((listener) => listener(message))
    previous?.()
  }
}

/** Test-only reset helper for auth/module state isolation. */
export function resetGoogleMapsApiLoaderForTests(): void {
  mapsLibraryPromise = null
  loadedApiKey = null
  authFailedMessage = null
  authHandlerRegistered = false
  authFailureListeners.clear()
}

async function resolveLoadedGoogleMapsBundle(): Promise<GoogleMapsBundle> {
  const useAdvancedMarker = Boolean(process.env.NEXT_PUBLIC_GOOGLE_MAP_ID?.trim())
  const mapsApi = window.google?.maps
  if (!mapsApi) {
    throw new Error('Google Maps JavaScript API failed to initialize.')
  }

  if (typeof mapsApi.importLibrary === 'function') {
    const [maps, markers] = await Promise.all([
      mapsApi.importLibrary('maps') as Promise<google.maps.MapsLibrary>,
      useAdvancedMarker
        ? (mapsApi.importLibrary('marker') as Promise<google.maps.MarkerLibrary>)
        : Promise.resolve({} as google.maps.MarkerLibrary),
    ])
    return { ...maps, ...markers }
  }

  if (typeof mapsApi.Map === 'function') {
    return {
      Map: mapsApi.Map,
    } as unknown as GoogleMapsBundle
  }

  throw new Error('Google Maps JavaScript API initialized without Map constructor.')
}

function cleanupExistingGoogleMapsScripts(): void {
  if (typeof document === 'undefined' || typeof window === 'undefined') return
  const scripts = document.querySelectorAll('script[src*="maps.googleapis.com"]')
  scripts.forEach((script) => script.remove())

  const globalGoogle = (window as unknown as { google?: { maps?: unknown } }).google
  if (globalGoogle && 'maps' in globalGoogle) {
    try {
      delete globalGoogle.maps
    } catch {
      globalGoogle.maps = undefined
    }
  }
}

async function bootstrapGoogleMapsScript(key: string): Promise<GoogleMapsBundle> {
  if (typeof window === 'undefined' || typeof document === 'undefined') {
    throw new Error('Google Maps can only be loaded in a browser context.')
  }

  cleanupExistingGoogleMapsScripts()

  try {
    await new Promise<void>((resolve, reject) => {
      const callbackName = `__zfGoogleMapsInit_${Date.now()}`
      const globalWindow = window as unknown as Record<string, unknown>

      const cleanupCallback = () => {
        try {
          delete globalWindow[callbackName]
        } catch {
          globalWindow[callbackName] = undefined
        }
      }

      globalWindow[callbackName] = () => {
        cleanupCallback()
        resolve()
      }

      const useAdvancedMarker = Boolean(process.env.NEXT_PUBLIC_GOOGLE_MAP_ID?.trim())
      const searchParams = new URLSearchParams({
        key,
        v: 'weekly',
        loading: 'async',
        libraries: useAdvancedMarker ? 'maps,marker' : 'maps',
        callback: callbackName,
      })

      const script = document.createElement('script')
      script.async = true
      script.referrerPolicy = 'strict-origin-when-cross-origin'
      script.src = `https://maps.googleapis.com/maps/api/js?${searchParams.toString()}`
      script.onerror = () => {
        cleanupCallback()
        reject(new Error('The Google Maps JavaScript API could not load.'))
      }
      document.head.append(script)
    })

    return await resolveLoadedGoogleMapsBundle()
  } catch (error: unknown) {
    mapsLibraryPromise = null
    throw error
  }
}

export async function loadGoogleMapsApi(apiKeyOverride?: string): Promise<GoogleMapsBundle> {
  const key = getEffectiveGoogleMapsApiKey(apiKeyOverride)
  const validation = validateGoogleMapsApiKeyFormat(key)

  if (!validation.valid) {
    throw new Error(
      validation.reason ??
        'Missing Google Maps API key. Enter and verify a key in System Configuration.',
    )
  }

  registerAuthFailureHandler()

  const keyChanged = loadedApiKey !== null && loadedApiKey !== key
  if (keyChanged || (authFailedMessage && loadedApiKey === key)) {
    mapsLibraryPromise = null
    authFailedMessage = null
  }

  if (mapsLibraryPromise && loadedApiKey === key) {
    return mapsLibraryPromise
  }

  loadedApiKey = key
  authFailedMessage = null

  mapsLibraryPromise = bootstrapGoogleMapsScript(key)
  return mapsLibraryPromise
}

export interface VerifyGoogleMapsResult {
  ok: boolean
  message: string
}

/** Verify a Google Maps API key by loading Maps JS API and waiting for verified tile render. */
export async function verifyGoogleMapsApiKey(
  apiKeyOverride?: string,
  probeTimeoutMs = 6000,
): Promise<VerifyGoogleMapsResult> {
  const key = getEffectiveGoogleMapsApiKey(apiKeyOverride)
  if (!key) {
    return {
      ok: false,
      message: 'No Google Maps API key provided. OpenStreetMap Leaflet fallback remains active.',
    }
  }

  const validation = validateGoogleMapsApiKeyFormat(key)
  if (!validation.valid) {
    return {
      ok: false,
      message:
        validation.reason ??
        'Invalid Google Maps API key format. Request blocked before reaching Google Maps.',
    }
  }

  if (typeof window === 'undefined' || typeof document === 'undefined') {
    return {
      ok: false,
      message: 'Verification requires an active browser environment.',
    }
  }

  authFailedMessage = null
  mapsLibraryPromise = null

      let authError: string | null = null
      let resolveAuthFailure: ((message: string) => void) | null = null

      const unsubscribe = subscribeGoogleMapsAuthFailure((message) => {
        authError = message
        resolveAuthFailure?.(message)
      })

      const originalConsoleError = console.error
      console.error = (...args: unknown[]) => {
        const joined = args.map((arg) => String(arg ?? '')).join(' ')
        if (joined.includes('Google Maps JavaScript API error:')) {
          const mappedMessage =
            'Please check your Google Console for API Key, Looks like the API Key has been deactivated!'
          authError = mappedMessage
          resolveAuthFailure?.(mappedMessage)
          return
        }
        originalConsoleError.apply(console, args)
      }

      const probeContainer = document.createElement('div')
      probeContainer.setAttribute('aria-hidden', 'true')
      probeContainer.style.position = 'fixed'
      probeContainer.style.left = '0'
      probeContainer.style.top = '0'
      probeContainer.style.width = '64px'
      probeContainer.style.height = '64px'
      probeContainer.style.opacity = '0.01'
      probeContainer.style.zIndex = '-1'
      probeContainer.style.pointerEvents = 'none'

      try {
        const { Map } = await loadGoogleMapsApi(key)
        if (authError) {
          cleanupExistingGoogleMapsScripts()
          loadedApiKey = null
          mapsLibraryPromise = null
          return { ok: false, message: authError }
        }

        document.body.append(probeContainer)
        const probeMap = new Map(probeContainer, {
          center: { lat: 28.6139, lng: 77.209 },
          zoom: 10,
          disableDefaultUI: true,
        })

        const probeOutcome = await new Promise<VerifyGoogleMapsResult>((resolve) => {
          let settled = false
          let graceTimer: ReturnType<typeof setTimeout> | null = null

          const finish = (outcome: VerifyGoogleMapsResult) => {
            if (settled) return
            settled = true
            clearTimeout(timeoutTimer)
            if (graceTimer) clearTimeout(graceTimer)
            resolve(outcome)
          }

          const timeoutTimer = setTimeout(() => {
            finish({
              ok: false,
              message:
                authError ??
                'Google Maps did not finish authenticating in time. Verify key restrictions and Maps JavaScript API.',
            })
          }, probeTimeoutMs)

          resolveAuthFailure = (message: string) => {
            finish({ ok: false, message })
          }

          const eventApi = (
            window as unknown as {
              google?: {
                maps?: {
                  event?: {
                    addListenerOnce?: (
                      instance: unknown,
                      eventName: string,
                      handler: () => void,
                    ) => void
                  }
                }
              }
            }
          ).google?.maps?.event

          if (eventApi?.addListenerOnce) {
            eventApi.addListenerOnce(probeMap, 'tilesloaded', () => {
              if (graceTimer || settled) return
              graceTimer = setTimeout(() => {
                const hasErrorOverlay =
                  probeContainer.textContent?.includes('Something went wrong') ?? false
                if (authError || hasErrorOverlay) {
                  finish({
                    ok: false,
                    message:
                      authError ??
                      'Google Maps rejected this API key or domain restriction.',
                  })
                } else {
                  finish({
                    ok: true,
                    message: 'Google Maps API key verified and active.',
                  })
                }
              }, 500)
            })
          } else {
            graceTimer = setTimeout(() => {
              if (authError) {
                finish({ ok: false, message: authError })
              } else {
                finish({
                  ok: true,
                  message: 'Google Maps API key verified and active.',
                })
              }
            }, Math.min(probeTimeoutMs, 2000))
          }
        })

        if (!probeOutcome.ok) {
          cleanupExistingGoogleMapsScripts()
          loadedApiKey = null
          mapsLibraryPromise = null
        }
        return probeOutcome
      } catch (error: unknown) {
        cleanupExistingGoogleMapsScripts()
        loadedApiKey = null
        mapsLibraryPromise = null
        return {
          ok: false,
          message:
            error instanceof Error
              ? error.message
              : 'Google Maps JavaScript API verification failed.',
        }
      } finally {
        console.error = originalConsoleError
        unsubscribe()
        probeContainer.remove()
      }
}
