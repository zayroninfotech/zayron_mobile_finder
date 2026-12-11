'use client'

/// <reference types="google.maps" />

import {
  forwardRef,
  useEffect,
  useImperativeHandle,
  useRef,
  useState,
  type ReactNode,
} from 'react'
import {
  loadGoogleMapsApi,
  subscribeGoogleMapsAuthFailure,
} from '@/shared/services/google-maps-api'
import {
  ON_SOVEREIGN_GOLD_HEX,
  SOVEREIGN_GOLD_DARK_HEX,
  SOVEREIGN_GOLD_HEX,
  TEARDROP_PIN_PATH,
  createGoldenPinElement,
  createMarkerInfoElement,
  type InteractiveGoogleMapHandle,
  type InteractiveGoogleMapProps,
  type MapPoint,
} from './map-types'

export type {
  InteractiveGoogleMapHandle,
  InteractiveGoogleMapProps,
  MapPoint,
} from './map-types'

export interface InteractiveGoogleMapCanvasProps extends InteractiveGoogleMapProps {
  apiKeyOverride?: string
  onLoadError?: (message: string) => void
}

const INDIA_DEFAULT_CENTER = { lat: 22.5937, lng: 78.9629 }
const INDIA_DEFAULT_ZOOM = 5
const INITIAL_ZOOM_IN_DELAY_MS = 2000
const ZOOM_ANIMATION_DURATION_MS = 950
const PIN_DROP_DELAY_MS = 500

const CUSTOM_MAP_ID = process.env.NEXT_PUBLIC_GOOGLE_MAP_ID?.trim() || undefined

const DARK_MAP_STYLES: google.maps.MapTypeStyle[] = [
  { elementType: 'geometry', stylers: [{ color: '#242f3e' }] },
  { elementType: 'labels.text.fill', stylers: [{ color: '#d8dce2' }] },
  { elementType: 'labels.text.stroke', stylers: [{ color: '#242f3e' }] },
  {
    featureType: 'road',
    elementType: 'geometry',
    stylers: [{ color: '#38414e' }],
  },
  {
    featureType: 'water',
    elementType: 'geometry',
    stylers: [{ color: '#17212b' }],
  },
]

type MapMarker = {
  kind: 'advanced' | 'legacy'
  marker: google.maps.marker.AdvancedMarkerElement | google.maps.Marker
  content?: HTMLDivElement
  displayNumber: number
  baseColor: string
  infoWindow: google.maps.InfoWindow
}

function buildLegacyMarkerIcon(isSelected: boolean): google.maps.Symbol {
  return {
    path: TEARDROP_PIN_PATH,
    fillColor: isSelected ? SOVEREIGN_GOLD_HEX : SOVEREIGN_GOLD_DARK_HEX,
    fillOpacity: 1,
    strokeColor: '#ffffff',
    strokeWeight: 2,
    scale: isSelected ? 0.96 : 0.78,
    anchor: new google.maps.Point(18, 45),
    labelOrigin: new google.maps.Point(18, 17.5),
  }
}

function disposeMarkerEntry(entry: MapMarker) {
  entry.infoWindow.close()
  if (entry.kind === 'advanced') {
    const advanced = entry.marker as google.maps.marker.AdvancedMarkerElement
    advanced.map = null
    advanced.replaceChildren()
  } else {
    ;(entry.marker as google.maps.Marker).setMap(null)
  }
}

function styleMarkerContent(
  content: HTMLDivElement,
  displayNumber: number,
  isSelected: boolean,
) {
  content.replaceChildren(createGoldenPinElement(displayNumber, isSelected))
}

export const InteractiveGoogleMapCanvas = forwardRef<
  InteractiveGoogleMapHandle,
  InteractiveGoogleMapCanvasProps
>(function InteractiveGoogleMapCanvas(
  {
    points,
    selectedPointId,
    accentHex = '#4E45DC',
    isDark = false,
    heightClassName = 'h-[22.5rem]',
    emptyTitle = 'No GPS coordinates saved yet',
    emptySubtitle = 'Click Locate to capture a live browser coordinate fix.',
    autoFocus = true,
    fitPointsOnLoad = false,
    onSelectPoint,
    apiKeyOverride,
    onLoadError,
    onMapReady,
  },
  ref,
) {
  const containerRef = useRef<HTMLDivElement | null>(null)
  const mapRef = useRef<google.maps.Map | null>(null)
  const polylineRef = useRef<google.maps.Polyline | null>(null)
  const accuracyCircleRef = useRef<google.maps.Circle | null>(null)
  const markersRef = useRef(new globalThis.Map<string, MapMarker>())
  const didFitPointsRef = useRef(false)
  const hasDoneInitialZoomRef = useRef(false)
  const onSelectPointRef = useRef(onSelectPoint)
  const onLoadErrorRef = useRef(onLoadError)
  const onMapReadyRef = useRef(onMapReady)
  const initialOptionsRef = useRef({
    initialPoint:
      points.find((point) => point.id === selectedPointId) ?? points[0] ?? null,
    isDark,
  })
  const [isMapReady, setIsMapReady] = useState(false)
  const [pinsVisible, setPinsVisible] = useState(false)
  const [mapError, setMapError] = useState<string | null>(null)

  const activePoint =
    points.find((point) => point.id === selectedPointId) ?? points[0] ?? null

  useEffect(() => {
    onSelectPointRef.current = onSelectPoint
  }, [onSelectPoint])

  useEffect(() => {
    onLoadErrorRef.current = onLoadError
  }, [onLoadError])

  useEffect(() => {
    onMapReadyRef.current = onMapReady
  }, [onMapReady])

  useImperativeHandle(
    ref,
    () => ({
      zoomIn: () => {
        const map = mapRef.current
        if (map) map.setZoom((map.getZoom() ?? 2) + 1)
      },
      zoomOut: () => {
        const map = mapRef.current
        if (map) map.setZoom((map.getZoom() ?? 2) - 1)
      },
      recenter: () => {
        const map = mapRef.current
        if (!map) return
        if (activePoint) {
          map.panTo({ lat: activePoint.latitude, lng: activePoint.longitude })
          map.setZoom(15)
        } else {
          map.setCenter({ lat: 0, lng: 0 })
          map.setZoom(2)
        }
      },
      flyTo: (lat, lng, zoom = 15) => {
        const map = mapRef.current
        if (!map) return
        map.panTo({ lat, lng })
        map.setZoom(zoom)
      },
      fitPoints: () => {
        const map = mapRef.current
        if (!map || points.length === 0) return
        if (points.length === 1) {
          map.setCenter({ lat: points[0].latitude, lng: points[0].longitude })
          map.setZoom(15)
          return
        }
        const bounds = new google.maps.LatLngBounds()
        points.forEach((point) => bounds.extend({ lat: point.latitude, lng: point.longitude }))
        map.fitBounds(bounds, 36)
      },
      focusPoint: (pointId) => {
        const map = mapRef.current
        const point = points.find((candidate) => candidate.id === pointId)
        const markerInfo = markersRef.current.get(pointId)
        if (!map || !point || !markerInfo) return
        map.panTo({ lat: point.latitude, lng: point.longitude })
        map.setZoom(14)
        markerInfo.infoWindow.open({ map, anchor: markerInfo.marker })
      },
    }),
    [activePoint, points],
  )

  useEffect(() => {
    let cancelled = false
    const container = containerRef.current
    if (!container) return

    setMapError(null)
    setIsMapReady(false)

    const unsubscribeAuthFailure = subscribeGoogleMapsAuthFailure((message) => {
      if (!cancelled) {
        setMapError(message)
        onLoadErrorRef.current?.(message)
      }
    })

    // Delay heavy WebGL/2D Map instantiation so rapid tab switches never leak contexts or burn Maps quota.
    const mountTimer = setTimeout(() => {
      if (cancelled || !container.isConnected) return
      void loadGoogleMapsApi(apiKeyOverride)
        .then(({ Map }) => {
          if (cancelled || !container.isConnected) return

          const { isDark: initialIsDark } = initialOptionsRef.current
          const mapOptions: google.maps.MapOptions = {
            center: INDIA_DEFAULT_CENTER,
            zoom: INDIA_DEFAULT_ZOOM,
            mapTypeControl: false,
            streetViewControl: false,
            fullscreenControl: false,
            zoomControl: false,
            clickableIcons: false,
            gestureHandling: 'cooperative',
          }

          if (CUSTOM_MAP_ID) {
            mapOptions.mapId = CUSTOM_MAP_ID
            if (typeof google !== 'undefined' && google.maps?.ColorScheme) {
              mapOptions.colorScheme = initialIsDark
                ? google.maps.ColorScheme.DARK
                : google.maps.ColorScheme.LIGHT
            }
          } else {
            mapOptions.styles = initialIsDark ? DARK_MAP_STYLES : []
          }

          mapRef.current = new Map(container, mapOptions)
          setIsMapReady(true)
          onMapReadyRef.current?.()
        })
        .catch((error: unknown) => {
          if (!cancelled) {
            const message =
              error instanceof Error ? error.message : 'Google Maps failed to load.'
            setMapError(message)
            onLoadErrorRef.current?.(message)
          }
        })
    }, 150)

    return () => {
      cancelled = true
      clearTimeout(mountTimer)
      unsubscribeAuthFailure()
      markersRef.current.forEach(disposeMarkerEntry)
      markersRef.current.clear()
      polylineRef.current?.setMap(null)
      accuracyCircleRef.current?.setMap(null)
      mapRef.current = null
      setIsMapReady(false)
    }
  }, [apiKeyOverride])

  useEffect(() => {
    if (!mapRef.current || !isMapReady) return
    if (CUSTOM_MAP_ID) {
      if (typeof google !== 'undefined' && google.maps?.ColorScheme) {
        mapRef.current.setOptions({
          colorScheme: isDark ? google.maps.ColorScheme.DARK : google.maps.ColorScheme.LIGHT,
        })
      }
    } else {
      mapRef.current.setOptions({ styles: isDark ? DARK_MAP_STYLES : [] })
    }
  }, [isDark, isMapReady])

  useEffect(() => {
    const map = mapRef.current
    if (!map || !isMapReady) return

    markersRef.current.forEach(disposeMarkerEntry)
    markersRef.current.clear()
    polylineRef.current?.setMap(null)
    polylineRef.current = null

    if (points.length === 0 || !pinsVisible) return

    try {
      const chronological = [...points].reverse()
      if (chronological.length > 1) {
        polylineRef.current = new google.maps.Polyline({
          map,
          path: chronological.map((point) => ({
            lat: point.latitude,
            lng: point.longitude,
          })),
          strokeColor: accentHex,
          strokeOpacity: 0.7,
          strokeWeight: 3,
          icons: [
            {
              icon: { path: 'M 0,-1 0,1', strokeOpacity: 0.7, scale: 3 },
              offset: '0',
              repeat: '12px',
            },
          ],
        })
      }

      const canUseAdvancedMarker =
        Boolean(CUSTOM_MAP_ID) && Boolean(google?.maps?.marker?.AdvancedMarkerElement)

      points.forEach((point, index) => {
        const displayNumber = point.stepNumber ?? points.length - index
        const baseColor = point.markerColor ?? '#334155'
        const zIndex = points.length - index
        const infoWindow = new google.maps.InfoWindow({
          content: createMarkerInfoElement(
            point,
            displayNumber,
            'google-map-info-window',
          ),
        })

        if (canUseAdvancedMarker) {
          const content = document.createElement('div')
          styleMarkerContent(content, displayNumber, false)
          const marker = new google.maps.marker.AdvancedMarkerElement({
            map,
            position: { lat: point.latitude, lng: point.longitude },
            title: point.label || 'GPS Fix',
            anchorLeft: '-50%',
            anchorTop: '-100%',
            gmpClickable: true,
            zIndex,
          })
          marker.append(content)
          marker.addEventListener('gmp-click', () => {
            infoWindow.open({ map, anchor: marker })
            onSelectPointRef.current?.(point.id)
          })
          markersRef.current.set(point.id, {
            kind: 'advanced',
            marker,
            content,
            displayNumber,
            baseColor,
            infoWindow,
          })
        } else {
          const marker = new google.maps.Marker({
            map,
            position: { lat: point.latitude, lng: point.longitude },
            title: point.label || 'GPS Fix',
            animation: google.maps.Animation.DROP,
            icon: buildLegacyMarkerIcon(false),
            label: {
              text: String(displayNumber),
              color: ON_SOVEREIGN_GOLD_HEX,
              fontSize: '10px',
              fontWeight: '800',
            },
            zIndex,
          })
          marker.addListener('click', () => {
            infoWindow.open({ map, anchor: marker })
            onSelectPointRef.current?.(point.id)
          })
          markersRef.current.set(point.id, {
            kind: 'legacy',
            marker,
            displayNumber,
            baseColor,
            infoWindow,
          })
        }
      })
    } catch (error: unknown) {
      const message =
        error instanceof Error ? error.message : 'Google Maps failed to render markers.'
      setMapError(message)
      onLoadErrorRef.current?.(message)
    }
  }, [accentHex, isMapReady, pinsVisible, points])

  useEffect(() => {
    const map = mapRef.current
    if (!map || !isMapReady || points.length === 0) return

    const smoothZoomToTarget = (
      targetLat: number,
      targetLng: number,
      targetZoom: number,
      onComplete: () => void,
    ) => {
      if (typeof map.moveCamera !== 'function' || typeof requestAnimationFrame !== 'function') {
        map.panTo({ lat: targetLat, lng: targetLng })
        map.setZoom(targetZoom)
        onComplete()
        return () => {}
      }

      const startCenter = map.getCenter()
      const startLat = startCenter?.lat() ?? INDIA_DEFAULT_CENTER.lat
      const startLng = startCenter?.lng() ?? INDIA_DEFAULT_CENTER.lng
      const startZoom = map.getZoom() ?? INDIA_DEFAULT_ZOOM
      const startTime = performance.now()
      let frameId = 0

      const easeInOutCubic = (t: number) =>
        t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2

      const step = (now: number) => {
        const elapsed = now - startTime
        const progress = Math.min(1, elapsed / ZOOM_ANIMATION_DURATION_MS)
        const eased = easeInOutCubic(progress)
        map.moveCamera({
          center: {
            lat: startLat + (targetLat - startLat) * eased,
            lng: startLng + (targetLng - startLng) * eased,
          },
          zoom: startZoom + (targetZoom - startZoom) * eased,
        })
        if (progress < 1) {
          frameId = requestAnimationFrame(step)
        } else {
          onComplete()
        }
      }

      frameId = requestAnimationFrame(step)
      return () => {
        if (frameId && typeof cancelAnimationFrame === 'function') {
          cancelAnimationFrame(frameId)
        }
      }
    }

    const applyTargetFocus = (instant: boolean) => {
      if (fitPointsOnLoad && !didFitPointsRef.current) {
        const bounds = new google.maps.LatLngBounds()
        points.forEach((point) => bounds.extend({ lat: point.latitude, lng: point.longitude }))
        if (points.length === 1) {
          if (instant) {
            map.panTo({ lat: points[0].latitude, lng: points[0].longitude })
            map.setZoom(15)
          } else {
            return smoothZoomToTarget(points[0].latitude, points[0].longitude, 15, () => {})
          }
        } else {
          map.fitBounds(bounds, 36)
        }
        didFitPointsRef.current = true
        return () => {}
      }

      if (autoFocus && activePoint) {
        if (instant) {
          map.panTo({ lat: activePoint.latitude, lng: activePoint.longitude })
          map.setZoom(Math.max(map.getZoom() ?? INDIA_DEFAULT_ZOOM, 15))
        } else {
          return smoothZoomToTarget(activePoint.latitude, activePoint.longitude, 15, () => {})
        }
      }
      return () => {}
    }

    if (!hasDoneInitialZoomRef.current) {
      let cancelZoom = () => {}
      let pinTimer: ReturnType<typeof setTimeout> | null = null
      const zoomDelayTimer = setTimeout(() => {
        hasDoneInitialZoomRef.current = true
        const target =
          fitPointsOnLoad && points.length === 1
            ? points[0]
            : activePoint ?? points[0]
        if (fitPointsOnLoad && points.length > 1) {
          const bounds = new google.maps.LatLngBounds()
          points.forEach((point) => bounds.extend({ lat: point.latitude, lng: point.longitude }))
          map.fitBounds(bounds, 36)
          didFitPointsRef.current = true
          pinTimer = setTimeout(() => setPinsVisible(true), PIN_DROP_DELAY_MS)
        } else if (target) {
          cancelZoom = smoothZoomToTarget(target.latitude, target.longitude, 15, () => {
            pinTimer = setTimeout(() => setPinsVisible(true), PIN_DROP_DELAY_MS)
          })
        } else {
          pinTimer = setTimeout(() => setPinsVisible(true), PIN_DROP_DELAY_MS)
        }
      }, INITIAL_ZOOM_IN_DELAY_MS)

      return () => {
        clearTimeout(zoomDelayTimer)
        if (pinTimer) clearTimeout(pinTimer)
        cancelZoom()
      }
    }

    applyTargetFocus(true)
  }, [activePoint, autoFocus, fitPointsOnLoad, isMapReady, points])

  useEffect(() => {
    const map = mapRef.current
    if (!map || !isMapReady) return

    accuracyCircleRef.current?.setMap(null)
    accuracyCircleRef.current = null

    if (!pinsVisible) return

    if (activePoint?.accuracy_meters && activePoint.accuracy_meters > 0) {
      accuracyCircleRef.current = new google.maps.Circle({
        map,
        center: { lat: activePoint.latitude, lng: activePoint.longitude },
        radius: Math.min(activePoint.accuracy_meters, 2500),
        strokeColor: accentHex,
        strokeOpacity: 0.8,
        strokeWeight: 1.5,
        fillColor: accentHex,
        fillOpacity: 0.12,
      })
    }
  }, [accentHex, activePoint, isMapReady, pinsVisible])

  useEffect(() => {
    const activeId = activePoint?.id
    markersRef.current.forEach((entry, pointId) => {
      const point = points.find((candidate) => candidate.id === pointId)
      if (!point) return
      const isSelected = pointId === activeId
      const zIndex = isSelected ? 1000 : points.length - points.indexOf(point)
      if (entry.kind === 'advanced' && entry.content) {
        styleMarkerContent(entry.content, entry.displayNumber, isSelected)
        ;(entry.marker as google.maps.marker.AdvancedMarkerElement).zIndex = zIndex
      } else if (entry.kind === 'legacy') {
        const legacy = entry.marker as google.maps.Marker
        legacy.setIcon(buildLegacyMarkerIcon(isSelected))
        legacy.setZIndex(zIndex)
      }
    })
  }, [accentHex, activePoint, isMapReady, points])

  let mapOverlay: ReactNode = null
  if (mapError) {
    mapOverlay = (
      <div
        role="alert"
        className="absolute inset-0 z-10 flex items-center justify-center bg-slate-50/95 p-6 text-center dark:bg-[#0B111E]/95"
      >
        <div className="max-w-md rounded-xl border border-rose-200 bg-white p-5 shadow-sm dark:border-rose-900 dark:bg-[#0F1623]">
          <p className="font-semibold text-slate-900 dark:text-white">
            Google Maps could not load
          </p>
          <p className="mt-2 text-sm text-slate-600 dark:text-slate-300">{mapError}</p>
          <p className="mt-2 text-sm text-slate-600 dark:text-slate-300">
            Enable the Maps JavaScript API and check the browser key restrictions.
          </p>
        </div>
      </div>
    )
  } else if (isMapReady && points.length === 0) {
    mapOverlay = (
      <div className="pointer-events-none absolute inset-0 z-10 flex items-center justify-center bg-slate-50/75 p-6 backdrop-blur-[0.0625rem] dark:bg-[#0B111E]/80">
        <div className="max-w-sm rounded-xl border border-slate-200 bg-white/95 p-5 text-center shadow-sm dark:border-slate-700 dark:bg-[#0F1623]/95">
          <p className="text-base font-semibold text-slate-900 dark:text-white">
            {emptyTitle}
          </p>
          <p className="mt-1 text-sm leading-relaxed text-slate-500 dark:text-slate-400">
            {emptySubtitle}
          </p>
        </div>
      </div>
    )
  }

  return (
    <div
      data-map-engine="google"
      className={['relative isolate w-full overflow-hidden', heightClassName].join(' ')}
    >
      <div
        ref={containerRef}
        className="h-full w-full bg-slate-100 dark:bg-[#0B111E]"
        aria-label="Interactive GPS Map"
      />
      {mapOverlay}
    </div>
  )
})
