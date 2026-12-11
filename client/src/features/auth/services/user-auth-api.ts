import { API_ENDPOINTS } from '@/shared/constants/api-urls'
import { httpClient } from '@/shared/services/http-client'
import type {
  AuthResponse,
  GoogleLoginData,
  LoginCredentials,
  SignupData,
  SignupResponse,
} from '@/shared/types/auth.types'

export const userAuthApi = {
  async usernameAvailability(username: string, signal?: AbortSignal): Promise<{ username: string; available: boolean }> {
    const query = new URLSearchParams({ username })
    const response = await httpClient.request<{ success: boolean; data: { username: string; available: boolean } }>(
      `${API_ENDPOINTS.usernameAvailability}?${query.toString()}`,
      { method: 'GET', signal, cache: 'no-store' },
    )
    return response.data
  },
  async emailAvailability(email: string, signal?: AbortSignal): Promise<{ email: string; available: boolean }> {
    const query = new URLSearchParams({ email })
    const response = await httpClient.request<{ success: boolean; data: { email: string; available: boolean } }>(
      `${API_ENDPOINTS.emailAvailability}?${query.toString()}`,
      { method: 'GET', signal, cache: 'no-store' },
    )
    return response.data
  },
  async signup(data: SignupData): Promise<SignupResponse> {
    await httpClient.getCsrfToken()
    return httpClient.signup(data)
  },

  async verifySignup(email: string, code: string): Promise<AuthResponse> {
    await httpClient.getCsrfToken()
    return httpClient.verifySignup(email, code)
  },

  async resendSignupVerification(email: string): Promise<void> {
    await httpClient.getCsrfToken()
    return httpClient.resendSignupVerification(email)
  },

  async login(credentials: LoginCredentials): Promise<AuthResponse> {
    await httpClient.getCsrfToken()
    return httpClient.login(credentials)
  },

  async requestPasswordReset(
    email: string,
    role?: 'USER' | 'SUPERADMIN',
  ): Promise<void> {
    await httpClient.getCsrfToken()
    await httpClient.request(API_ENDPOINTS.passwordResetRequest, {
      method: 'POST',
      body: JSON.stringify(role ? { email, role } : { email }),
    })
  },

  async confirmPasswordReset(data: {
    email: string
    code: string
    new_password: string
    role?: 'USER' | 'SUPERADMIN'
  }): Promise<AuthResponse> {
    await httpClient.getCsrfToken()
    return httpClient.request<AuthResponse>(API_ENDPOINTS.passwordResetConfirm, {
      method: 'POST',
      body: JSON.stringify(data),
    })
  },

  async logout(): Promise<void> {
    return httpClient.logout()
  },

  async refresh(): Promise<AuthResponse> {
    return httpClient.refresh('USER')
  },

  async googleLogin(data: GoogleLoginData): Promise<AuthResponse> {
    await httpClient.getCsrfToken()
    return httpClient.googleLogin(data)
  },

  async getProfile() {
    return httpClient.getProfile()
  },

  async updatePassword(
    currentPassword: string,
    newPassword: string,
  ): Promise<{ success: boolean; data: { password_changed: boolean } }> {
    return httpClient.updatePassword(currentPassword, newPassword)
  },
}
