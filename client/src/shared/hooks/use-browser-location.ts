// # useBrowserLocation Hook
// React hook for browser geolocation

import { useState, useEffect, useCallback } from 'react'
import { geolocationService, type GeolocationPosition, type GeolocationError } from '@/shared/services/geolocation-service'

export interface UseBrowserLocationReturn {
  position: GeolocationPosition | null
  error: GeolocationError | null
  isLoading: boolean
  requestLocation: () => Promise<void>
  watchLocation: () => void
  stopWatching: () => void
}

export function useBrowserLocation(): UseBrowserLocationReturn {
  const [position, setPosition] = useState<GeolocationPosition | null>(null)
  const [error, setError] = useState<GeolocationError | null>(null)
  const [isLoading, setIsLoading] = useState(false)

  const requestLocation = useCallback(async () => {
    setIsLoading(true)
    setError(null)
    try {
      const pos = await geolocationService.getCurrentPosition()
      setPosition(pos)
    } catch (err) {
      setError(err as GeolocationError)
    } finally {
      setIsLoading(false)
    }
  }, [])

  const watchLocation = useCallback(() => {
    setError(null)
    geolocationService.watchPosition(
      (pos) => setPosition(pos),
      (err) => setError(err)
    )
  }, [])

  const stopWatching = useCallback(() => {
    geolocationService.clearWatch()
  }, [])

  useEffect(() => {
    return () => {
      geolocationService.clearWatch()
    }
  }, [])

  return {
    position,
    error,
    isLoading,
    requestLocation,
    watchLocation,
    stopWatching,
  }
}
