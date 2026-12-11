// # Google Maps Link Utility
// Build Google Maps URLs for external links

import { buildGoogleMapsUrl, buildGoogleMapsDirectionsUrl } from '@/shared/constants/google-maps-urls'

export interface Coordinates {
  latitude: number
  longitude: number
}

export interface LatLng {
  lat: number
  lng: number
}

const toLatLng = (coords: Coordinates): LatLng => ({
  lat: coords.latitude,
  lng: coords.longitude,
})

export const openInGoogleMaps = (coords: Coordinates, options?: { zoom?: number; label?: string }): void => {
  const url = buildGoogleMapsUrl(coords.latitude, coords.longitude, options)
  window.open(url, '_blank', 'noopener,noreferrer')
}

export const openDirectionsInGoogleMaps = (
  origin: Coordinates,
  destination: Coordinates
): void => {
  const url = buildGoogleMapsDirectionsUrl(toLatLng(origin), toLatLng(destination))
  window.open(url, '_blank', 'noopener,noreferrer')
}

export const copyGoogleMapsLink = async (coords: Coordinates): Promise<void> => {
  const url = buildGoogleMapsUrl(coords.latitude, coords.longitude)
  await navigator.clipboard.writeText(url)
}
