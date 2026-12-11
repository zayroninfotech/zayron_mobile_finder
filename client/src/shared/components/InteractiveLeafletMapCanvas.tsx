'use client'

import L from 'leaflet'
import 'leaflet/dist/leaflet.css'
import './InteractiveLeafletMap.css'
import { forwardRef, useEffect, useImperativeHandle, useRef, useState } from 'react'
import {
  createGoldenPinElement,
  createMarkerInfoElement,
  type InteractiveGoogleMapHandle,
  type InteractiveGoogleMapProps,
} from './map-types'

const OPENSTREETMAP_TILE_URL = 'https://tile.openstreetmap.org/{z}/{x}/{y}.png'
const OPENSTREETMAP_ATTRIBUTION =
  '&copy; <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener noreferrer">OpenStreetMap</a> contributors'

interface LeafletMarkerEntry {
  marker: L.Marker
  displayNumber: number
  baseColor: string
}

function createPinIcon(displayNumber: number, _color: string, isSelected: boolean): L.DivIcon {
  const width = isSelected ? 34 : 28
  const height = isSelected ? 45 : 37
  return L.divIcon({
    className: 'zf-leaflet-pin-wrapper',
    html: createGoldenPinElement(displayNumber, isSelected, 'zf-leaflet-pin-drop'),
    iconSize: [width, height],
    iconAnchor: [width / 2, height - 2],
    popupAnchor: [0, -(height - 4)],
  })
}

/** Interactive OpenStreetMap canvas powered by Leaflet. */
export const InteractiveLeafletMapCanvas = forwardRef<
  InteractiveGoogleMapHandle,
  InteractiveGoogleMapProps
>(function InteractiveLeafletMapCanvas(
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
    onMapReady,
  },
  ref,
) {
  const containerRef = useRef<HTMLDivElement | null>(null)
  const mapRef = useRef<L.Map | null>(null)
  const polylineRef = useRef<L.Polyline | null>(null)
  const accuracyCircleRef = useRef<L.Circle | null>(null)
  const markersRef = useRef(new globalThis.Map<string, LeafletMarkerEntry>())
  const didFitPointsRef = useRef(false)
  const hasDoneInitialZoomRef = useRef(false)
  const onSelectPointRef = useRef(onSelectPoint)
  const onMapReadyRef = useRef(onMapReady)
  const initialPointRef = useRef(
    points.find((point) => point.id === selectedPointId) ?? points[0] ?? null,
  )
  const [isMapReady, setIsMapReady] = useState(false)
  const [pinsVisible, setPinsVisible] = useState(false)

  const activePoint =
    points.find((point) => point.id === selectedPointId) ?? points[0] ?? null

  useEffect(() => {
    onSelectPointRef.current = onSelectPoint
  }, [onSelectPoint])

  useEffect(() => {
    onMapReadyRef.current = onMapReady
  }, [onMapReady])

  useImperativeHandle(
    ref,
    () => ({
      zoomIn: () => {
        mapRef.current?.zoomIn()
      },
      zoomOut: () => {
        mapRef.current?.zoomOut()
      },
      recenter: () => {
        const map = mapRef.current
        if (!map) return
        if (activePoint) {
          map.setView([activePoint.latitude, activePoint.longitude], 15, { animate: true })
        } else {
          map.setView([0, 0], 2, { animate: true })
        }
      },
      flyTo: (lat, lng, zoom = 15) => {
        mapRef.current?.flyTo([lat, lng], zoom)
      },
      fitPoints: () => {
        const map = mapRef.current
        if (!map || points.length === 0) return
        if (points.length === 1) {
          map.setView([points[0].latitude, points[0].longitude], 15)
          return
        }
        const bounds = L.latLngBounds(
          points.map((point) => [point.latitude, point.longitude] as [number, number]),
        )
        map.fitBounds(bounds, { padding: [36, 36] })
      },
      focusPoint: (pointId) => {
        const map = mapRef.current
        const point = points.find((candidate) => candidate.id === pointId)
        const entry = markersRef.current.get(pointId)
        if (!map || !point || !entry) return
        map.setView([point.latitude, point.longitude], 14, { animate: true })
        entry.marker.openPopup()
      },
    }),
    [activePoint, points],
  )

  useEffect(() => {
    const container = containerRef.current
    if (!container) return

    const initialPoint = initialPointRef.current
    const map = L.map(container, {
      center: [22.5937, 78.9629],
      zoom: 5,
      zoomControl: false,
      scrollWheelZoom: false,
      attributionControl: true,
    })

    L.tileLayer(OPENSTREETMAP_TILE_URL, {
      attribution: OPENSTREETMAP_ATTRIBUTION,
      maxZoom: 19,
    }).addTo(map)

    mapRef.current = map
    setIsMapReady(true)
    onMapReadyRef.current?.()

    const frameId =
      typeof requestAnimationFrame === 'function'
        ? requestAnimationFrame(() => map.invalidateSize({ animate: false }))
        : null

    let resizeObserver: ResizeObserver | null = null
    if (typeof ResizeObserver !== 'undefined') {
      resizeObserver = new ResizeObserver(() => {
        map.invalidateSize({ animate: false })
      })
      resizeObserver.observe(container)
    }

    return () => {
      if (frameId !== null && typeof cancelAnimationFrame === 'function') {
        cancelAnimationFrame(frameId)
      }
      resizeObserver?.disconnect()
      markersRef.current.forEach((entry) => entry.marker.remove())
      markersRef.current.clear()
      polylineRef.current?.remove()
      polylineRef.current = null
      accuracyCircleRef.current?.remove()
      accuracyCircleRef.current = null
      map.remove()
      mapRef.current = null
      setIsMapReady(false)
    }
  }, [])

  useEffect(() => {
    const map = mapRef.current
    if (!map || !isMapReady) return

    markersRef.current.forEach((entry) => entry.marker.remove())
    markersRef.current.clear()
    polylineRef.current?.remove()
    polylineRef.current = null

    if (points.length === 0 || !pinsVisible) return

    const chronological = [...points].reverse()
    if (chronological.length > 1) {
      polylineRef.current = L.polyline(
        chronological.map((point) => [point.latitude, point.longitude] as [number, number]),
        {
          color: accentHex,
          opacity: 0.75,
          weight: 3,
          dashArray: '6, 6',
        },
      ).addTo(map)
    }

    points.forEach((point, index) => {
      const displayNumber = point.stepNumber ?? points.length - index
      const baseColor = point.markerColor ?? '#334155'
      const zIndexOffset = points.length - index

      const marker = L.marker([point.latitude, point.longitude], {
        title: point.label || 'GPS Fix',
        icon: createPinIcon(displayNumber, baseColor, false),
        zIndexOffset,
      }).addTo(map)

      marker.bindPopup(
        createMarkerInfoElement(point, displayNumber, 'zf-leaflet-popup-body'),
      )
      marker.on('click', () => {
        onSelectPointRef.current?.(point.id)
      })

      markersRef.current.set(point.id, {
        marker,
        displayNumber,
        baseColor,
      })
    })
  }, [accentHex, isMapReady, pinsVisible, points])

  useEffect(() => {
    const map = mapRef.current
    if (!map || !isMapReady || points.length === 0) return

    const applyTargetFocus = (animateFly: boolean) => {
      if (fitPointsOnLoad && !didFitPointsRef.current) {
        if (points.length === 1) {
          if (animateFly) {
            map.flyTo([points[0].latitude, points[0].longitude], 15, {
              animate: true,
              duration: 0.95,
            })
          } else {
            map.setView([points[0].latitude, points[0].longitude], 15)
          }
        } else {
          const bounds = L.latLngBounds(
            points.map((point) => [point.latitude, point.longitude] as [number, number]),
          )
          if (animateFly) {
            map.flyToBounds(bounds, { padding: [36, 36], duration: 0.95 })
          } else {
            map.fitBounds(bounds, { padding: [36, 36] })
          }
        }
        didFitPointsRef.current = true
        return
      }

      if (autoFocus && activePoint) {
        if (animateFly) {
          map.flyTo([activePoint.latitude, activePoint.longitude], 15, {
            animate: true,
            duration: 0.95,
          })
        } else {
          map.panTo([activePoint.latitude, activePoint.longitude])
          map.setZoom(Math.max(map.getZoom(), 14))
        }
      }
    }

    if (!hasDoneInitialZoomRef.current) {
      let pinTimer: ReturnType<typeof setTimeout> | null = null
      const zoomTimer = setTimeout(() => {
        hasDoneInitialZoomRef.current = true
        applyTargetFocus(true)
        pinTimer = setTimeout(() => setPinsVisible(true), 950 + 500)
      }, 2000)
      return () => {
        clearTimeout(zoomTimer)
        if (pinTimer) clearTimeout(pinTimer)
      }
    }

    applyTargetFocus(false)
  }, [activePoint, autoFocus, fitPointsOnLoad, isMapReady, points])

  useEffect(() => {
    const map = mapRef.current
    if (!map || !isMapReady) return

    accuracyCircleRef.current?.remove()
    accuracyCircleRef.current = null

    if (!pinsVisible) return

    if (activePoint?.accuracy_meters && activePoint.accuracy_meters > 0) {
      accuracyCircleRef.current = L.circle(
        [activePoint.latitude, activePoint.longitude],
        {
          radius: Math.min(activePoint.accuracy_meters, 2500),
          color: accentHex,
          opacity: 0.8,
          weight: 1.5,
          fillColor: accentHex,
          fillOpacity: 0.12,
        },
      ).addTo(map)
    }
  }, [accentHex, activePoint, isMapReady, pinsVisible])

  useEffect(() => {
    if (!isMapReady) return
    const activeId = activePoint?.id
    markersRef.current.forEach((entry, pointId) => {
      const point = points.find((candidate) => candidate.id === pointId)
      if (!point) return
      const isSelected = pointId === activeId
      const color = point.markerColor ?? (isSelected ? accentHex : '#334155')
      const zIndexOffset = isSelected ? 1000 : points.length - points.indexOf(point)
      entry.marker.setIcon(createPinIcon(entry.displayNumber, color, isSelected))
      entry.marker.setZIndexOffset(zIndexOffset)
    })
  }, [accentHex, activePoint, isMapReady, points])

  return (
    <div
      data-map-engine="leaflet"
      className={[
        'zf-leaflet-root relative isolate z-0 w-full overflow-hidden',
        isDark ? 'zf-leaflet-dark' : '',
        heightClassName,
      ]
        .filter(Boolean)
        .join(' ')}
    >
      <div
        ref={containerRef}
        className="h-full w-full bg-slate-100 dark:bg-[#0B111E]"
        aria-label="Interactive OpenStreetMap GPS Map"
      />
      {isMapReady && points.length === 0 ? (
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
      ) : null}
    </div>
  )
})
