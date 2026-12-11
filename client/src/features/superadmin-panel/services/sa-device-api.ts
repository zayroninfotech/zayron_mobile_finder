// Device management for SuperAdmin panel

import { httpClient } from '@/shared/services/http-client'
import { API_ENDPOINTS } from '@/shared/constants/api-urls'
import type { Device } from '@/shared/types/device.types'
import type { LocationUpdate } from '@/shared/types/location.types'

function toOptionalNumber(value: string | number | null, field: string): number | null {
  if (value === null) return null
  const parsed = Number(value)
  if (!Number.isFinite(parsed)) {
    throw new Error(`The server returned an invalid ${field}.`)
  }
  return parsed
}

export type DevicePayload = Omit<Device, 'last_location'> & {
  last_location:
    | (Omit<LocationUpdate, 'latitude' | 'longitude' | 'accuracy_meters'> & {
        latitude: string | number | null
        longitude: string | number | null
        accuracy_meters: string | number | null
      })
    | null
}

export function normalizeDevice(device: DevicePayload): Device {
  return {
    ...device,
    last_location: device.last_location
      ? {
          ...device.last_location,
          id: String(device.last_location.id),
          latitude: toOptionalNumber(device.last_location.latitude, 'latitude'),
          longitude: toOptionalNumber(device.last_location.longitude, 'longitude'),
          accuracy_meters: toOptionalNumber(
            device.last_location.accuracy_meters,
            'accuracy',
          ),
        }
      : null,
  }
}

interface DeviceEnvelope {
  success: boolean
  data: {
    devices: DevicePayload[]
  }
}

export const saDeviceApi = {
  async getAllDevices(signal?: AbortSignal): Promise<Device[]> {
    const response = await httpClient.request<DeviceEnvelope>(
      API_ENDPOINTS.saDevices,
      { signal },
    )
    return response.data.devices.map(normalizeDevice)
  },

  async getDevice(deviceId: string): Promise<Device | null> {
    const response = await httpClient.request<{
      success: boolean
      data: { devices: DevicePayload[] }
    }>(`${API_ENDPOINTS.saDevices}?q=${encodeURIComponent(deviceId)}`)
    const device = response.data.devices.find((item) => item.id === deviceId)
    return device ? normalizeDevice(device) : null
  },

  async deleteDevice(deviceId: string): Promise<{ success: boolean }> {
    throw new Error(`SuperAdmin device deletion is not supported for device ${deviceId}.`)
  },
}
