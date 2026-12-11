// Profile management API for user panel

import { httpClient } from '@/shared/services/http-client'
import { API_ENDPOINTS } from '@/shared/constants/api-urls'
import type { User } from '@/shared/types/auth.types'

export const userProfileApi = {
  async getProfile(): Promise<User> {
    const response = await httpClient.getProfile()
    return response.data.profile ?? response.data.account
  },

  async updateProfile(data: Partial<User>): Promise<User> {
    const response = await httpClient.updateProfile(data)
    return response.data.profile
  },

  async changePassword(currentPassword: string, newPassword: string): Promise<{ success: boolean }> {
    return httpClient.updatePassword(currentPassword, newPassword)
  },

  async requestPasswordReset(email: string): Promise<void> {
    await httpClient.getCsrfToken()
    await httpClient.request(API_ENDPOINTS.passwordResetRequest, {
      method: 'POST',
      body: JSON.stringify({ email, role: 'USER' }),
    })
  },

  async deleteAccount(confirmEmail: string): Promise<{ deleted: boolean }> {
    await httpClient.getCsrfToken()
    const response = await httpClient.request<{ success: boolean; data: { deleted: boolean } }>(
      API_ENDPOINTS.profile,
      {
        method: 'DELETE',
        body: JSON.stringify({ confirm_email: confirmEmail }),
      },
    )
    return response.data
  },
}
