// Live location tracking for user panel

import { useState, useEffect, useCallback } from 'react'
import { userLocationApi } from '../services/user-location-api'
import { geolocationService, type GeolocationPosition } from '@/shared/services/geolocation-service'
import type { LocationUpdate, LocationConsent } from '@/shared/types/location.types'

export interface UseUserLiveLocationReturn {
  consent: LocationConsent | null
  currentLocation: GeolocationPosition | null
  locationHistory: LocationUpdate[]
  isLoading: boolean
  isUpdating: boolean
  error: Error | null
  requestConsent: () => Promise<void>
  revokeConsent: () => Promise<void>
  refreshLocation: () => Promise<void>
}

export function useUserLiveLocation(): UseUserLiveLocationReturn {
  const [consent, setConsent] = useState<LocationConsent | null>(null)
  const [currentLocation, setCurrentLocation] = useState<GeolocationPosition | null>(null)
  const [locationHistory, setLocationHistory] = useState<LocationUpdate[]>([])
  const [isLoading, setIsLoading] = useState(true)
  const [isUpdating, setIsUpdating] = useState(false)
  const [error, setError] = useState<Error | null>(null)

  const fetchConsent = useCallback(async () => {
    try {
      setError(null)
      const data = await userLocationApi.getConsent()
      setConsent(data)
    } catch (err) {
      setError(err instanceof Error ? err : new Error('Unable to load location consent'))
    } finally {
      setIsLoading(false)
    }
  }, [])

  const fetchHistory = useCallback(async () => {
    if (!consent?.consented) return
    try {
      const data = await userLocationApi.getHistory()
      setLocationHistory(data.locations)
    } catch (err) {
      setError(err instanceof Error ? err : new Error('Unable to load location history'))
    }
  }, [consent])

  useEffect(() => {
    fetchConsent()
  }, [fetchConsent])

  useEffect(() => {
    fetchHistory()
  }, [fetchHistory, consent])

  const requestConsent = async () => {
    try {
      setIsLoading(true)
      setError(null)
      const data = await userLocationApi.updateConsent(true)
      setConsent(data)
      const history = await userLocationApi.getHistory()
      setLocationHistory(history.locations)
    } catch (err) {
      setError(err instanceof Error ? err : new Error('Unable to enable location sharing'))
    } finally {
      setIsLoading(false)
    }
  }

  const revokeConsent = async () => {
    try {
      setIsLoading(true)
      setError(null)
      const data = await userLocationApi.updateConsent(false)
      setConsent(data)
      setLocationHistory([])
    } catch (err) {
      setError(err instanceof Error ? err : new Error('Unable to disable location sharing'))
    } finally {
      setIsLoading(false)
    }
  }

  const refreshLocation = async () => {
    if (!consent?.consented) return
    setIsUpdating(true)
    setError(null)
    try {
      const pos = await geolocationService.getCurrentPosition()
      setCurrentLocation(pos)
      await userLocationApi.updateLocation({
        latitude: pos.latitude,
        longitude: pos.longitude,
        accuracy_meters: pos.accuracy,
      })
      await fetchHistory()
    } catch (err) {
      setError(err instanceof Error ? err : new Error(String(err)))
    } finally {
      setIsUpdating(false)
    }
  }

  return {
    consent,
    currentLocation,
    locationHistory,
    isLoading,
    isUpdating,
    error,
    requestConsent,
    revokeConsent,
    refreshLocation,
  }
}
