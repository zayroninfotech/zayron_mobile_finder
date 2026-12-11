// # useDynamicBanner Hook
// Fetch and manage dynamic banner from SuperAdmin

import { useState, useEffect, useCallback } from 'react'
import { httpClient } from '@/shared/services/http-client'
import type { Banner } from '@/shared/types/banner.types'

export interface UseDynamicBannerReturn {
  banner: Banner | null
  isLoading: boolean
  error: Error | null
  refetch: () => Promise<void>
}

export function useDynamicBanner(): UseDynamicBannerReturn {
  const [banner, setBanner] = useState<Banner | null>(null)
  const [isLoading, setIsLoading] = useState(true)
  const [error, setError] = useState<Error | null>(null)

  const fetchBanner = useCallback(async () => {
    try {
      setIsLoading(true)
      // TODO: Implement banner API endpoint
      // const response = await httpClient.get('/api/v1/banners/active')
      // setBanner(response.data)
    } catch (err) {
      setError(err as Error)
    } finally {
      setIsLoading(false)
    }
  }, [])

  useEffect(() => {
    fetchBanner()
  }, [fetchBanner])

  return {
    banner,
    isLoading,
    error,
    refetch: fetchBanner,
  }
}
