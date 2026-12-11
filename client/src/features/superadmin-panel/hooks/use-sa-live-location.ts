// # useSaLiveLocation Hook
// SuperAdmin live location monitoring

import { useState, useEffect, useCallback } from 'react'
import { saLocationApi } from '../services/sa-location-api'
import type { SuperAdminLocationUser } from '../services/sa-location-api'
import type { LocationUpdate } from '@/shared/types/location.types'

export interface UseSaLiveLocationReturn {
  locations: LocationUpdate[]
  users: SuperAdminLocationUser[]
  selectedUserId: string | null
  isLoading: boolean
  error: Error | null
  fetchLocations: (userId?: string) => Promise<void>
  selectUser: (userId: string | null) => void
  setUserLocationPolicy: (
    userId: string,
    adminDisabled: boolean,
    reason: string,
  ) => Promise<void>
}

export function useSaLiveLocation(): UseSaLiveLocationReturn {
  const [locations, setLocations] = useState<LocationUpdate[]>([])
  const [users, setUsers] = useState<SuperAdminLocationUser[]>([])
  const [selectedUserId, setSelectedUserId] = useState<string | null>(null)
  const [isLoading, setIsLoading] = useState(true)
  const [error, setError] = useState<Error | null>(null)

  const fetchLocations = useCallback(async (userId?: string) => {
    try {
      setIsLoading(true)
      setError(null)
      if (userId) {
        const data = await saLocationApi.getUserLocations(userId)
        setLocations(data)
      } else {
        const data = await saLocationApi.getAllLocations()
        setLocations(data.locations)
        setUsers(data.users)
      }
    } catch (err) {
      setError(err instanceof Error ? err : new Error('Unable to load locations.'))
    } finally {
      setIsLoading(false)
    }
  }, [])

  const selectUser = useCallback((userId: string | null) => {
    setSelectedUserId(userId)
    fetchLocations(userId || undefined)
  }, [fetchLocations])

  const setUserLocationPolicy = async (
    userId: string,
    adminDisabled: boolean,
    reason: string,
  ) => {
    try {
      setError(null)
      await saLocationApi.setUserLocationPolicy(userId, adminDisabled, reason)
      await fetchLocations()
    } catch (err) {
      setError(err instanceof Error ? err : new Error('Unable to update location policy.'))
    }
  }

  useEffect(() => {
    fetchLocations()
  }, [fetchLocations])

  return {
    locations,
    users,
    selectedUserId,
    isLoading,
    error,
    fetchLocations,
    selectUser,
    setUserLocationPolicy,
  }
}
