// # HTTP Client
// Centralized API client with auth handling

import { API_ENDPOINTS } from '@/shared/constants/api-urls'
import type {
  AuthResponse,
  GoogleLoginData,
  SignupResponse,
  SignupData,
  User,
} from '@/shared/types/auth.types'

export type ApiFieldErrors = Record<string, string[]>

function errorRecord(value: unknown): Record<string, unknown> {
  return value !== null && typeof value === 'object' && !Array.isArray(value)
    ? value as Record<string, unknown>
    : {}
}

function errorMessages(value: unknown): string[] {
  if (typeof value === 'string') return value.trim() ? [value] : []
  if (Array.isArray(value)) return value.flatMap(errorMessages)
  const record = errorRecord(value)
  return typeof record.message === 'string' ? [record.message] : []
}

const VALIDATION_FIELDS = ['full_name', 'username', 'email', 'password', 'phone', 'non_field_errors', 'code', 'new_password', 'current_password', 'identifier']

function parseFieldErrors(payload: Record<string, unknown>): ApiFieldErrors {
  const nested = errorRecord(payload.error)
  const sources = [payload, errorRecord(nested.details), errorRecord(nested.errors), errorRecord(payload.errors)]
  const fields: ApiFieldErrors = {}
  for (const field of VALIDATION_FIELDS) {
    for (const source of sources) {
      // Top-level code is often a machine-readable error code, not a form field.
      if (source === payload && field === 'code' && typeof source[field] === 'string') continue
      const messages = errorMessages(source[field])
      if (messages.length) fields[field] = messages
    }
  }
  return fields
}

const AUTH_ERROR_CODES = new Set([
  'not_authenticated',
  'authentication_failed',
  'token_not_valid',
])

function isMissingOrExpiredAuth(status: number, body: unknown): boolean {
  if (status === 401) return true
  if (status !== 403) return false
  const payload = errorRecord(body)
  const nested = errorRecord(payload.error)
  const code =
    typeof nested.code === 'string'
      ? nested.code
      : typeof payload.code === 'string'
        ? payload.code
        : ''
  if (code === 'csrf_failed') return false
  if (AUTH_ERROR_CODES.has(code)) return true
  const msg = (
    errorMessages(nested.message)[0] ??
    errorMessages(payload.detail)[0] ??
    errorMessages(payload.message)[0] ??
    ''
  ).toLowerCase()
  return (
    msg.includes('authentication credentials were not provided') ||
    msg.includes('invalid or expired') ||
    msg.includes('authentication token')
  )
}

function isPublicAuthUrl(url: string): boolean {
  return (
    url.includes('/auth/login') ||
    url.includes('/auth/signup') ||
    url.includes('/auth/refresh') ||
    url.includes('/auth/google') ||
    url.includes('/auth/password-reset') ||
    url.includes('/auth/username-availability') ||
    url.includes('/auth/email-availability') ||
    url.includes('/auth/csrf')
  )
}

function retryAfterSeconds(value: string | null): number | undefined {
  if (!value) return undefined
  const seconds = /^\d+$/.test(value) ? Number(value) : Math.ceil((Date.parse(value) - Date.now()) / 1000)
  return Number.isFinite(seconds) ? Math.max(0, seconds) : undefined
}

export class HttpClientError extends Error {
  constructor(
    message: string,
    readonly status: number,
    readonly code?: string,
    readonly fieldErrors: ApiFieldErrors = {},
    readonly retryAfter?: number,
  ) {
    super(message)
    this.name = 'HttpClientError'
  }
}

class HttpClient {
  private baseUrl: string
  private csrfBootstrap: Promise<string> | null = null
  private refreshCookiePromises: Record<'USER' | 'SUPERADMIN', Promise<boolean> | null> = {
    USER: null,
    SUPERADMIN: null,
  }

  constructor(baseUrl = '') {
    this.baseUrl = baseUrl
  }

  private async tryRefreshAccessCookie(role: 'USER' | 'SUPERADMIN'): Promise<boolean> {
    if (typeof window === 'undefined') return false
    const inFlight = this.refreshCookiePromises[role]
    if (inFlight) return inFlight

    const promise = (async () => {
      try {
        const csrf = await this.getCsrfToken()
        const response = await fetch(
          role === 'SUPERADMIN' ? API_ENDPOINTS.saRefresh : API_ENDPOINTS.refresh,
          {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
              'X-CSRFToken': csrf,
            },
            credentials: 'include',
            cache: 'no-store',
            body: JSON.stringify({ role }),
          },
        )
        return response.ok
      } catch {
        return false
      }
    })().finally(() => {
      this.refreshCookiePromises[role] = null
    })

    this.refreshCookiePromises[role] = promise
    return promise
  }

  private readCsrfCookie(): string {
    if (typeof document === 'undefined') return ''
    return document.cookie.split(';').map(part => part.trim())
      .find(part => part.startsWith('zf_csrf='))?.slice('zf_csrf='.length) ?? ''
  }

  async request<T>(url: string, options: RequestInit = {}): Promise<T> {
    const method = (options.method ?? 'GET').toUpperCase()
    const unsafe = !['GET', 'HEAD', 'OPTIONS', 'TRACE'].includes(method)
    const headers = new Headers(options.headers)
    if (!headers.has('Content-Type')) headers.set('Content-Type', 'application/json')
    if (unsafe) {
      if (typeof window === 'undefined' || new URL(url, window.location.href).origin !== window.location.origin) {
        throw new HttpClientError('Use the same-origin API for secure requests.', 0, 'csrf_origin')
      }
      headers.set('X-CSRFToken', await this.getCsrfToken())
    } else {
      headers.delete('X-CSRFToken')
    }
    const send = () => fetch(url, { ...options, headers, credentials: 'include', ...(unsafe ? { cache: 'no-store' as const } : {}) })
    let response = await send()
    // Retry only a confirmed CSRF rejection, which occurs before the view runs.
    // Never retry arbitrary 403, timeout, or non-replayable request bodies.
    if (unsafe && response.status === 403 && (typeof options.body === 'string' || options.body == null)) {
      const rejected = errorRecord(await response.clone().json().catch(() => null))
      if (rejected.code === 'csrf_failed') {
        headers.set('X-CSRFToken', await this.getCsrfToken(true))
        response = await send()
      }
    }
    if (
      (response.status === 401 || response.status === 403) &&
      typeof window !== 'undefined' &&
      !isPublicAuthUrl(url)
    ) {
      const authBody =
        response.status === 403
          ? await response.clone().json().catch(() => null)
          : null
      if (isMissingOrExpiredAuth(response.status, authBody)) {
        const bodyHasSuperAdmin =
          typeof options.body === 'string' && options.body.includes('"SUPERADMIN"')
        const role: 'USER' | 'SUPERADMIN' =
          bodyHasSuperAdmin ||
          url.includes('/superadmin/') ||
          window.location.pathname.startsWith('/superadmin')
            ? 'SUPERADMIN'
            : 'USER'
        const refreshed = await this.tryRefreshAccessCookie(role)
        if (refreshed) {
          if (unsafe) {
            headers.set('X-CSRFToken', await this.getCsrfToken())
          }
          response = await send()
        }
      }
    }

    if (!response.ok) {
      const payload = errorRecord(await response.json().catch(() => null))
      const nested = errorRecord(payload.error)
      const fields = response.status === 400 || response.status === 409
        ? parseFieldErrors(payload) : {}
      const firstFieldError = Object.values(fields).flat()[0]
      const retryAfter = retryAfterSeconds(response.headers.get('Retry-After'))
      const errorCode = typeof nested.code === 'string' ? nested.code : typeof payload.code === 'string' ? payload.code : undefined
      let message = errorMessages(nested.message)[0] ?? errorMessages(payload.detail)[0]
        ?? errorMessages(payload.message)[0] ?? firstFieldError ?? 'Unable to complete the request. Please try again.'
      if (response.status === 429) {
        message = retryAfter !== undefined
          ? `Too many attempts. Try again in ${Math.max(1, Math.ceil(retryAfter / 60))} minute(s).`
          : 'Too many attempts. Please try again later.'
      } else if (response.status >= 500 && errorCode !== 'email_delivery_failed') {
        message = 'The service is temporarily unavailable. Please try again.'
      }
      throw new HttpClientError(message, response.status, errorCode, fields, retryAfter)
    }

    return response.json()
  }

  async getCsrfToken(force = false): Promise<string> {
    if (typeof window === 'undefined' || new URL(API_ENDPOINTS.csrf, window.location.href).origin !== window.location.origin) {
      throw new HttpClientError('CSRF requires the same-origin browser API.', 0, 'csrf_origin')
    }
    const cookie = this.readCsrfCookie()
    if (cookie && !force) return cookie
    if (!this.csrfBootstrap) {
      this.csrfBootstrap = (async () => {
        const response = await fetch(API_ENDPOINTS.csrf, { credentials: 'include', cache: 'no-store' })
        const token = this.readCsrfCookie()
        if (!response.ok || !token) {
          throw new HttpClientError('Unable to establish a secure session. Enable cookies and reload.', response.status, 'csrf_unavailable')
        }
        return token
      })().finally(() => { this.csrfBootstrap = null })
    }
    return this.csrfBootstrap
  }

  // Auth
  async signup(data: SignupData): Promise<SignupResponse> {
    return this.request(API_ENDPOINTS.signup, {
      method: 'POST',
      body: JSON.stringify(data),
    })
  }

  async verifySignup(email: string, code: string): Promise<AuthResponse> {
    return this.request(API_ENDPOINTS.signupVerify, {
      method: 'POST',
      body: JSON.stringify({ email, code }),
    })
  }

  async resendSignupVerification(email: string): Promise<void> {
    await this.request(API_ENDPOINTS.signupResendVerification, {
      method: 'POST',
      body: JSON.stringify({ email }),
    })
  }

  async login(data: { identifier: string; password: string; role?: 'USER' | 'SUPERADMIN' }): Promise<AuthResponse> {
    return this.request(API_ENDPOINTS.login, {
      method: 'POST',
      body: JSON.stringify(data),
    })
  }

  async logout(): Promise<void> {
    await this.getCsrfToken()
    await this.request(API_ENDPOINTS.logout, {
      method: 'POST',
      body: JSON.stringify({ role: 'USER' }),
    })
  }

  async refresh(role: 'USER' | 'SUPERADMIN' = 'USER'): Promise<AuthResponse> {
    await this.getCsrfToken()
    return this.request(API_ENDPOINTS.refresh, {
      method: 'POST',
      body: JSON.stringify({ role }),
    })
  }

  async googleLogin(data: GoogleLoginData): Promise<AuthResponse> {
    return this.request(API_ENDPOINTS.google, {
      method: 'POST',
      body: JSON.stringify(data),
    })
  }

  // Account
  async getProfile(): Promise<{ success: boolean; data: { account: User; profile: User } }> {
    return this.request(API_ENDPOINTS.me)
  }

  async updateProfile(data: Partial<User>): Promise<{ success: boolean; data: { profile: User } }> {
    await this.getCsrfToken()
    return this.request(API_ENDPOINTS.profile, {
      method: 'PATCH',
      body: JSON.stringify(data),
    })
  }

  async updatePassword(currentPassword: string, newPassword: string): Promise<{ success: boolean; data: { password_changed: boolean } }> {
    await this.getCsrfToken()
    return this.request(API_ENDPOINTS.profile, {
      method: 'PATCH',
      body: JSON.stringify({
        current_password: currentPassword,
        new_password: newPassword,
      }),
    })
  }

  async updateLocationConsent(consented: boolean): Promise<{ success: boolean; data: { consented: boolean; location_consent: boolean; location_consent_updated_at: string | null } }> {
    await this.getCsrfToken()
    return this.request(API_ENDPOINTS.locationConsent, {
      method: 'POST',
      body: JSON.stringify({ consented }),
    })
  }

  async getLocations(): Promise<{ success: boolean; data: { consented: boolean; location_consent_updated_at: string | null; locations: unknown[] } }> {
    return this.request(API_ENDPOINTS.locations)
  }

  async updateLocation(data: { latitude: number; longitude: number; accuracy_meters?: number | null }): Promise<unknown> {
    await this.getCsrfToken()
    return this.request(API_ENDPOINTS.locations, {
      method: 'POST',
      body: JSON.stringify(data),
    })
  }
}

export const httpClient = new HttpClient()