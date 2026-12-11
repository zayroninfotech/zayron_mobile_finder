// # useSaDashboard Hook
// SuperAdmin dashboard data management

import { useState, useEffect, useCallback } from 'react'
import { saDashboardApi } from '../services/sa-dashboard-api'

export interface UseSaDashboardReturn {
  stats: {
    totalUsers: number
    activeUsers: number
    totalDevices: number
    activeDevices: number
    totalLocations: number
    locationsToday: number
  } | null
  recentActivity: Array<{
    id: string
    type: string
    user: string
    timestamp: string
    details: string
  }>
  isLoading: boolean
  error: Error | null
  refetch: () => Promise<void>
}

export function useSaDashboard(): UseSaDashboardReturn {
  const [stats, setStats] = useState<UseSaDashboardReturn['stats']>(null)
  const [recentActivity, setRecentActivity] = useState<UseSaDashboardReturn['recentActivity']>([])
  const [isLoading, setIsLoading] = useState(true)
  const [error, setError] = useState<Error | null>(null)

  const fetchDashboard = useCallback(async () => {
    try {
      setIsLoading(true)
      setError(null)
      const [statsData, activityData] = await Promise.all([
        saDashboardApi.getStats(),
        saDashboardApi.getRecentActivity(),
      ])
      setStats(statsData)
      setRecentActivity(activityData)
    } catch (err) {
      setError(err as Error)
    } finally {
      setIsLoading(false)
    }
  }, [])

  useEffect(() => {
    fetchDashboard()
  }, [fetchDashboard])

  return {
    stats,
    recentActivity,
    isLoading,
    error,
    refetch: fetchDashboard,
  }
}
