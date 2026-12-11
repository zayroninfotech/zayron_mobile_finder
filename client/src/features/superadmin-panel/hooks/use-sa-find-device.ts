// # useSaFindDevice Hook
// SuperAdmin find device functionality

import { useState, useCallback } from 'react'
import { saDeviceApi } from '../services/sa-device-api'
import type { Device } from '@/shared/types/device.types'

export interface UseSaFindDeviceReturn {
  devices: Device[]
  selectedDevice: Device | null
  searchQuery: string
  isLoading: boolean
  error: Error | null
  fetchDevices: () => Promise<void>
  selectDevice: (device: Device) => void
  setSearchQuery: (query: string) => void
  filteredDevices: Device[]
}

export function useSaFindDevice(): UseSaFindDeviceReturn {
  const [devices, setDevices] = useState<Device[]>([])
  const [selectedDevice, setSelectedDevice] = useState<Device | null>(null)
  const [searchQuery, setSearchQuery] = useState('')
  const [isLoading, setIsLoading] = useState(false)
  const [error, setError] = useState<Error | null>(null)

  const fetchDevices = useCallback(async () => {
    try {
      setIsLoading(true)
      const data = await saDeviceApi.getAllDevices()
      setDevices(data)
    } catch (err) {
      setError(err as Error)
    } finally {
      setIsLoading(false)
    }
  }, [])

  const selectDevice = useCallback((device: Device) => {
    setSelectedDevice(device)
  }, [])

  const filteredDevices = devices.filter(
    (device) =>
      device.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
      device.id.includes(searchQuery)
  )

  return {
    devices,
    selectedDevice,
    searchQuery,
    isLoading,
    error,
    fetchDevices,
    selectDevice,
    setSearchQuery,
    filteredDevices,
  }
}
