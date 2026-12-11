// # useSaAuth Hook
// SuperAdmin authentication state management

import { useState, useEffect, useCallback } from 'react'
import { saAuthApi } from '../services/sa-auth-api'
import type { User } from '@/shared/types/auth.types'

export interface UseSaAuthReturn {
  user: User | null
  isAuthenticated: boolean
  isLoading: boolean
  error: Error | null
  login: (identifier: string, password: string) => Promise<void>
  logout: () => Promise<void>
  refreshAuth: () => Promise<void>
}

export function useSaAuth(): UseSaAuthReturn {
  const [user, setUser] = useState<User | null>(null)
  const [isLoading, setIsLoading] = useState(true)
  const [error, setError] = useState<Error | null>(null)

  const refreshAuth = useCallback(async () => {
    try {
      setIsLoading(true)
      const response = await saAuthApi.getProfile()
      setUser((response as { success: boolean; data: { account: User } }).data?.account || null)
    } catch (err) {
      setUser(null)
    } finally {
      setIsLoading(false)
    }
  }, [])

  useEffect(() => {
    refreshAuth()
  }, [refreshAuth])

  const login = async (identifier: string, password: string) => {
    try {
      setError(null)
      const response = await saAuthApi.login(identifier, password)
      if (response.success && response.data) {
        setUser(response.data.account)
      } else {
        throw new Error(response.error?.message || 'Login failed')
      }
    } catch (err) {
      setError(err as Error)
      throw err
    }
  }

  const logout = async () => {
    try {
      await saAuthApi.logout()
      setUser(null)
    } catch (err) {
      setError(err as Error)
    }
  }

  return {
    user,
    isAuthenticated: !!user,
    isLoading,
    error,
    login,
    logout,
    refreshAuth,
  }
}
