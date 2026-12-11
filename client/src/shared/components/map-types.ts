export interface MapPoint {
  id: string
  latitude: number
  longitude: number
  accuracy_meters?: number | null
  created_at: string
  label?: string
  stepNumber?: number
  markerColor?: string
  timestampLabel?: string
}

export interface InteractiveGoogleMapHandle {
  zoomIn: () => void
  zoomOut: () => void
  recenter: () => void
  flyTo: (lat: number, lng: number, zoom?: number) => void
  fitPoints: () => void
  focusPoint: (pointId: string) => void
}

export interface InteractiveGoogleMapProps {
  points: MapPoint[]
  selectedPointId?: string | null
  accentHex?: string
  isDark?: boolean
  heightClassName?: string
  emptyTitle?: string
  emptySubtitle?: string
  autoFocus?: boolean
  fitPointsOnLoad?: boolean
  onSelectPoint?: (pointId: string) => void
  onMapReady?: () => void
}

export const SOVEREIGN_GOLD_HEX = '#f59e0b'
export const SOVEREIGN_GOLD_DARK_HEX = '#d97706'
export const ON_SOVEREIGN_GOLD_HEX = '#090d16'

/** Classic teardrop map-pin SVG path inside a 36x48 viewBox (tip anchored at 18,45). */
export const TEARDROP_PIN_PATH =
  'M18 2C9.163 2 2 9.163 2 18c0 10.5 13.4 24.4 15.16 26.2a1.2 1.2 0 0 0 1.68 0C20.6 42.4 34 28.5 34 18 34 9.163 26.837 2 18 2Z'

/** Build a Sovereign Gold teardrop pin DOM SVG element with an inner numbered cutout. */
export function createGoldenPinElement(
  displayNumber: number,
  isSelected: boolean,
  extraClassName = '',
): HTMLDivElement {
  const width = isSelected ? 34 : 28
  const height = isSelected ? 45 : 37
  const wrapper = document.createElement('div')
  wrapper.className = extraClassName
  Object.assign(wrapper.style, {
    width: `${width}px`,
    height: `${height}px`,
    cursor: 'pointer',
    filter: isSelected
      ? 'drop-shadow(0 4px 8px rgba(9, 13, 22, 0.35))'
      : 'drop-shadow(0 2px 5px rgba(9, 13, 22, 0.25))',
  })

  const svgNs = 'http://www.w3.org/2000/svg'
  const svg = document.createElementNS(svgNs, 'svg')
  svg.setAttribute('viewBox', '0 0 36 48')
  svg.setAttribute('width', String(width))
  svg.setAttribute('height', String(height))

  const pinShape = document.createElementNS(svgNs, 'path')
  pinShape.setAttribute('d', TEARDROP_PIN_PATH)
  pinShape.setAttribute('fill', isSelected ? SOVEREIGN_GOLD_HEX : SOVEREIGN_GOLD_DARK_HEX)
  pinShape.setAttribute('stroke', '#ffffff')
  pinShape.setAttribute('stroke-width', '2.2')
  svg.append(pinShape)

  const innerCircle = document.createElementNS(svgNs, 'circle')
  innerCircle.setAttribute('cx', '18')
  innerCircle.setAttribute('cy', '17.5')
  innerCircle.setAttribute('r', '8.5')
  innerCircle.setAttribute('fill', '#ffffff')
  svg.append(innerCircle)

  const label = document.createElementNS(svgNs, 'text')
  label.setAttribute('x', '18')
  label.setAttribute('y', '21')
  label.setAttribute('text-anchor', 'middle')
  label.setAttribute('fill', ON_SOVEREIGN_GOLD_HEX)
  label.setAttribute('font-size', '11')
  label.setAttribute('font-weight', '800')
  label.setAttribute('font-family', 'system-ui, -apple-system, sans-serif')
  label.textContent = String(displayNumber)
  svg.append(label)

  wrapper.append(svg)
  return wrapper
}

/** Build an XSS-safe DOM popup node shared by Google Maps InfoWindow and Leaflet Popup. */
export function createMarkerInfoElement(
  point: MapPoint,
  displayNumber: number,
  className: string,
): HTMLDivElement {
  const content = document.createElement('div')
  content.className = className

  const heading = document.createElement('strong')
  heading.textContent = `#${displayNumber} ${point.label || 'GPS Fix'}`
  content.append(heading)

  const coordinates = document.createElement('div')
  coordinates.textContent = `${point.latitude.toFixed(5)}, ${point.longitude.toFixed(5)}`
  content.append(coordinates)

  if (point.accuracy_meters && point.accuracy_meters > 0) {
    const accuracy = document.createElement('div')
    accuracy.textContent = `Accuracy: ±${Math.round(point.accuracy_meters)}m`
    content.append(accuracy)
  }

  if (point.timestampLabel || point.created_at) {
    const timestamp = document.createElement('div')
    timestamp.textContent =
      point.timestampLabel || new Date(point.created_at).toLocaleString()
    content.append(timestamp)
  }

  return content
}
