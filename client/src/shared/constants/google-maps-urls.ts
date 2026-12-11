// # Google Maps URL Constants

export const GOOGLE_MAPS_BASE_URL = 'https://www.google.com/maps'

export const buildGoogleMapsUrl = (
  latitude: number,
  longitude: number,
  options?: { zoom?: number; label?: string }
): string => {
  const params = new URLSearchParams()
  params.set('q', `${latitude},${longitude}`)
  if (options?.zoom) params.set('z', options.zoom.toString())
  if (options?.label) params.set('ll', `${latitude},${longitude}`)
  return `${GOOGLE_MAPS_BASE_URL}/?${params.toString()}`
}

export const buildGoogleMapsDirectionsUrl = (
  origin: { lat: number; lng: number },
  destination: { lat: number; lng: number }
): string => {
  return `${GOOGLE_MAPS_BASE_URL}/dir/${origin.lat},${origin.lng}/${destination.lat},${destination.lng}`
}
