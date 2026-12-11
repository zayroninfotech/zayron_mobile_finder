// Find device functionality for user panel

import { useState, useCallback, useEffect } from 'react'
import { userDeviceApi } from '../services/user-device-api'
import type { Device, DeviceRegistration } from '@/shared/types/device.types'

export interface UseUserFindDeviceReturn {
  devices: Device[]
  selectedDevice: Device | null
  isLoading: boolean
  isRegistering: boolean
  deletingDeviceId: string | null
  error: Error | null
  fetchDevices: () => Promise<void>
  selectDevice: (device: Device) => void
  registerDevice: (data: DeviceRegistration) => Promise<Device | null>
  deleteDevice: (deviceId: string) => Promise<boolean>
}

export function useUserFindDevice(): UseUserFindDeviceReturn {
  const [devices, setDevices] = useState<Device[]>([])
  const [selectedDevice, setSelectedDevice] = useState<Device | null>(null)
  const [isLoading, setIsLoading] = useState(true)
  const [isRegistering, setIsRegistering] = useState(false)
  const [deletingDeviceId, setDeletingDeviceId] = useState<string | null>(null)
  const [error, setError] = useState<Error | null>(null)

  const fetchDevices = useCallback(async () => {
    try {
      setIsLoading(true)
      setError(null)
      const data = await userDeviceApi.getDevices()
      setDevices(data)
    } catch (cause: unknown) {
      setError(cause instanceof Error ? cause : new Error('Unable to load devices'))
    } finally {
      setIsLoading(false)
    }
  }, [])

  useEffect(() => {
    void fetchDevices()
  }, [fetchDevices])

  const selectDevice = useCallback((device: Device) => {
    setSelectedDevice(device)
  }, [])

  const registerDevice = useCallback(async (data: DeviceRegistration) => {
    setIsRegistering(true)
    setError(null)
    try {
      const device = await userDeviceApi.registerDevice(data)
      setDevices((current) => [
        device,
        ...current.filter((existing) => existing.id !== device.id),
      ])
      setSelectedDevice(device)
      return device
    } catch (cause: unknown) {
      setError(cause instanceof Error ? cause : new Error('Unable to register device'))
      return null
    } finally {
      setIsRegistering(false)
    }
  }, [])

  const deleteDevice = useCallback(async (deviceId: string) => {
    setDeletingDeviceId(deviceId)
    setError(null)
    try {
      await userDeviceApi.deleteDevice(deviceId)
      setDevices((current) => current.filter((device) => device.id !== deviceId))
      setSelectedDevice((current) => (current?.id === deviceId ? null : current))
      return true
    } catch (cause: unknown) {
      setError(cause instanceof Error ? cause : new Error('Unable to delete device'))
      return false
    } finally {
      setDeletingDeviceId(null)
    }
  }, [])

  return {
    devices,
    selectedDevice,
    isLoading,
    isRegistering,
    deletingDeviceId,
    error,
    fetchDevices,
    selectDevice,
    registerDevice,
    deleteDevice,
  }
}
