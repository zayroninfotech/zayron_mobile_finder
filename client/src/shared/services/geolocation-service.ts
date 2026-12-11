// # Geolocation Service
// Browser geolocation wrapper with permissions handling

export interface GeolocationPosition {
  latitude: number
  longitude: number
  accuracy: number
  timestamp: number
}

export interface GeolocationError {
  code: number
  message: string
}

export class GeolocationService {
  private watchId: number | null = null

  async getCurrentPosition(): Promise<GeolocationPosition> {
    return new Promise((resolve, reject) => {
      if (!navigator.geolocation) {
        reject({ code: 0, message: 'Geolocation not supported' })
        return
      }

      navigator.geolocation.getCurrentPosition(
        (position) => {
          resolve({
            latitude: Number(position.coords.latitude.toFixed(7)),
            longitude: Number(position.coords.longitude.toFixed(7)),
            accuracy: Number.isFinite(position.coords.accuracy)
              ? Number(position.coords.accuracy.toFixed(2))
              : 0,
            timestamp: position.timestamp,
          })
        },
        (error) => {
          reject({
            code: error.code,
            message: error.message,
          })
        },
        {
          enableHighAccuracy: true,
          timeout: 10000,
          maximumAge: 0,
        }
      )
    })
  }

  watchPosition(
    onSuccess: (position: GeolocationPosition) => void,
    onError: (error: GeolocationError) => void
  ): number {
    if (!navigator.geolocation) {
      onError({ code: 0, message: 'Geolocation not supported' })
      return -1
    }

    this.watchId = navigator.geolocation.watchPosition(
      (position) => {
        onSuccess({
          latitude: Number(position.coords.latitude.toFixed(7)),
          longitude: Number(position.coords.longitude.toFixed(7)),
          accuracy: Number.isFinite(position.coords.accuracy)
            ? Number(position.coords.accuracy.toFixed(2))
            : 0,
          timestamp: position.timestamp,
        })
      },
      (error) => {
        onError({
          code: error.code,
          message: error.message,
        })
      },
      {
        enableHighAccuracy: true,
        timeout: 10000,
        maximumAge: 1000,
      }
    )

    return this.watchId
  }

  clearWatch(): void {
    if (this.watchId !== null) {
      navigator.geolocation.clearWatch(this.watchId)
      this.watchId = null
    }
  }

  async requestPermission(): Promise<PermissionState> {
    if (!navigator.permissions) {
      return 'prompt'
    }
    const permission = await navigator.permissions.query({ name: 'geolocation' })
    return permission.state
  }
}

export const geolocationService = new GeolocationService()
