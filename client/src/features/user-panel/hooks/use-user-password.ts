// Password management for user panel

import { useState, useCallback } from 'react'
import { userProfileApi } from '../services/user-profile-api'

export interface UseUserPasswordReturn {
  isLoading: boolean
  error: Error | null
  success: boolean
  changePassword: (currentPassword: string, newPassword: string) => Promise<void>
  reset: () => void
}

export function useUserPassword(): UseUserPasswordReturn {
  const [isLoading, setIsLoading] = useState(false)
  const [error, setError] = useState<Error | null>(null)
  const [success, setSuccess] = useState(false)

  const changePassword = async (currentPassword: string, newPassword: string) => {
    try {
      setIsLoading(true)
      setError(null)
      setSuccess(false)
      await userProfileApi.changePassword(currentPassword, newPassword)
      setSuccess(true)
    } catch (err) {
      setError(err as Error)
    } finally {
      setIsLoading(false)
    }
  }

  const reset = () => {
    setError(null)
    setSuccess(false)
  }

  return { isLoading, error, success, changePassword, reset }
}
