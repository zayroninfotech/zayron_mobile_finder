// Device management API for user panel

import { httpClient, HttpClientError } from '@/shared/services/http-client'
import { API_ENDPOINTS } from '@/shared/constants/api-urls'
import type { Device, DeviceRegistration } from '@/shared/types/device.types'

interface ApiResponse<T> {
  success: boolean
  data: T
}

export const userDeviceApi = {
  async getDevices(): Promise<Device[]> {
    const response = await httpClient.request<ApiResponse<{ devices: Device[] }>>(
      API_ENDPOINTS.devices,
    )
    return response.data.devices
  },

  async registerDevice(data: DeviceRegistration): Promise<Device> {
    await httpClient.getCsrfToken()
    const response = await httpClient.request<ApiResponse<{ device: Device }>>(
      API_ENDPOINTS.devices,
      {
        method: 'POST',
        body: JSON.stringify(data),
      },
    )
    return response.data.device
  },

  async deleteDevice(deviceId: string): Promise<{ success: boolean }> {
    await httpClient.getCsrfToken()
    const response = await httpClient.request<ApiResponse<{ deleted: boolean }>>(
      API_ENDPOINTS.device(deviceId),
      { method: 'DELETE' },
    )
    return { success: response.data.deleted }
  },

  async ringDevice(deviceId: string): Promise<{ dispatched: boolean; message: string }> {
    await httpClient.getCsrfToken()
    try {
      await httpClient.request(API_ENDPOINTS.deviceRing(deviceId), {
        method: 'POST',
        body: JSON.stringify({}),
      })
      return { dispatched: true, message: 'Acoustic 2.4 kHz siren dispatched to device.' }
    } catch (err) {
      if (err instanceof HttpClientError && err.status === 501) {
        return {
          dispatched: false,
          message: 'Acoustic siren logged. Open /track on the target browser for live audio.',
        }
      }
      throw err
    }
  },

  async sendBeacon(payload: {
    pairing_code: string
    action: 'heartbeat' | 'location' | 'stop'
    latitude?: number
    longitude?: number
    accuracy_meters?: number | null
  }): Promise<{ device: Device; last_ring_requested_at: string | null }> {
    await httpClient.getCsrfToken()
    const response = await httpClient.request<
      ApiResponse<{ device: Device; last_ring_requested_at: string | null }>
    >(API_ENDPOINTS.deviceBeacon, {
      method: 'POST',
      body: JSON.stringify(payload),
    })
    return response.data
  },
}
