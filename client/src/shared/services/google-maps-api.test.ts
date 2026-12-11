import assert from 'node:assert/strict'
import { afterEach, beforeEach, describe, test } from 'node:test'
import {
  getEffectiveGoogleMapsApiKey,
  loadGoogleMapsApi,
  resetGoogleMapsApiLoaderForTests,
  subscribeGoogleMapsAuthFailure,
  validateGoogleMapsApiKeyFormat,
  verifyGoogleMapsApiKey,
} from './google-maps-api'

const REALISTIC_SYNTHETIC_KEY = 'AIzaSyD4k9mQp2Lx8NvR7wYz3JcB6tFhG1sK0uE'

describe('google-maps-api frontend-fed key loader and test', () => {
  const hadWindow = 'window' in globalThis
  const originalWindow = (globalThis as { window?: unknown }).window

  beforeEach(() => {
    resetGoogleMapsApiLoaderForTests()
    Object.defineProperty(globalThis, 'window', {
      value: {},
      configurable: true,
      writable: true,
    })
  })

  afterEach(() => {
    resetGoogleMapsApiLoaderForTests()
    if (hadWindow) {
      Object.defineProperty(globalThis, 'window', {
        value: originalWindow,
        configurable: true,
        writable: true,
      })
    } else {
      Reflect.deleteProperty(globalThis, 'window')
    }
  })

  test('uses only the frontend-supplied API key', () => {
    assert.equal(getEffectiveGoogleMapsApiKey('  frontend-key-1  '), 'frontend-key-1')
    assert.equal(getEffectiveGoogleMapsApiKey('   '), '')
  })

  test('loadGoogleMapsApi rejects cleanly when no frontend API key is given', async () => {
    await assert.rejects(() => loadGoogleMapsApi(''), /Missing Google Maps API key/)
  })

  test('verifyGoogleMapsApiKey returns ok=false when no frontend API key is given', async () => {
    const result = await verifyGoogleMapsApiKey('')
    assert.equal(result.ok, false)
    assert.match(result.message, /No Google Maps API key provided/)
  })

  test('validates prefix, length, postfix, injection, and fake-key entropy locally', () => {
    assert.equal(validateGoogleMapsApiKeyFormat(REALISTIC_SYNTHETIC_KEY).valid, true)

    assert.equal(validateGoogleMapsApiKeyFormat('sk_live_1234567890').errorCode, 'prefix')
    assert.equal(validateGoogleMapsApiKeyFormat('AIzaShortKey').errorCode, 'length')
    assert.equal(
      validateGoogleMapsApiKeyFormat('AIzaSyD4k9mQp2Lx8NvR7wYz3JcB6tFhG1sK0=A').errorCode,
      'injection',
    )
    assert.equal(
      validateGoogleMapsApiKeyFormat('AIzaSyD4k9mQp2Lx8NvR7wYz3JcB6tFhG1s0000').errorCode,
      'postfix',
    )
    assert.equal(
      validateGoogleMapsApiKeyFormat('AIzaSyD4k9mQp2Lx8NvR7wFake3JcB6tFhG1sK9').errorCode,
      'fake_pattern',
    )
    assert.equal(
      validateGoogleMapsApiKeyFormat('AIzaSyAAAAk9mQp2Lx8NvR7wYz3JcB6tFhG1sK0').errorCode,
      'fake_pattern',
    )
    assert.equal(
      validateGoogleMapsApiKeyFormat('AIzaSy123456789012345678901234567890123').errorCode,
      'fake_pattern',
    )
    assert.equal(
      validateGoogleMapsApiKeyFormat('AIzaAbCdEfAbCdEfAbCdEfAbCdEfAbCdEfAbCdE').errorCode,
      'low_entropy',
    )
  })

  test('blocks fake or malformed keys before touching Google Maps or gm_authFailure', async () => {
    const fakeResult = await verifyGoogleMapsApiKey('AIzaSyFakeKeyAttempt1234567890123456789')
    assert.equal(fakeResult.ok, false)
    assert.match(fakeResult.message, /blocked before reaching Google Maps/i)
    assert.equal((globalThis.window as { gm_authFailure?: unknown }).gm_authFailure, undefined)

    await assert.rejects(
      () => loadGoogleMapsApi('AIzaSyAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA'),
      /blocked before reaching Google Maps/i,
    )
    assert.equal((globalThis.window as { gm_authFailure?: unknown }).gm_authFailure, undefined)
  })

  test('subscribeGoogleMapsAuthFailure broadcasts auth failure after gm_authFailure', async () => {
    const events: string[] = []
    const unsubscribe = subscribeGoogleMapsAuthFailure((msg) => {
      events.push(msg)
    })

    await assert.rejects(() => loadGoogleMapsApi(REALISTIC_SYNTHETIC_KEY))
    const registeredHandler = (globalThis.window as { gm_authFailure?: () => void })
      .gm_authFailure
    assert.equal(typeof registeredHandler, 'function')

    registeredHandler?.()
    assert.equal(events.length, 1)
    assert.match(events[0] ?? '', /authentication failed/i)

    unsubscribe()
  })
})
