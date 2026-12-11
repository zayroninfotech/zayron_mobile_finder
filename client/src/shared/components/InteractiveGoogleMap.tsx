'use client'

import dynamic from 'next/dynamic'
import { forwardRef, useEffect, useState } from 'react'
import {
  reportGoogleMapsRuntimeError,
  resolveActiveMapEngine,
  syncMapProviderConfigFromServer,
  useMapProviderConfig,
} from '@/shared/services/map-provider-config'
import type {
  InteractiveGoogleMapHandle,
  InteractiveGoogleMapProps,
} from './map-types'

const DynamicGoogleMapCanvas = dynamic(
  () =>
    import('./InteractiveGoogleMapCanvas').then(
      (module) => module.InteractiveGoogleMapCanvas,
    ),
  {
    ssr: false,
    loading: () => (
      <div className="flex h-[22.5rem] w-full items-center justify-center bg-slate-100 text-sm font-medium text-slate-500 dark:bg-[#0B111E] dark:text-slate-400">
        Loading Google Maps…
      </div>
    ),
  },
)

const DynamicLeafletMapCanvas = dynamic(
  () =>
    import('./InteractiveLeafletMapCanvas').then(
      (module) => module.InteractiveLeafletMapCanvas,
    ),
  {
    ssr: false,
    loading: () => (
      <div className="flex h-[22.5rem] w-full items-center justify-center bg-slate-100 text-sm font-medium text-slate-500 dark:bg-[#0B111E] dark:text-slate-400">
        Loading OpenStreetMap…
      </div>
    ),
  },
)

export type {
  InteractiveGoogleMapHandle,
  InteractiveGoogleMapProps,
  MapPoint,
} from './map-types'

export const InteractiveGoogleMap = forwardRef<
  InteractiveGoogleMapHandle,
  InteractiveGoogleMapProps
>(function InteractiveGoogleMap(props, ref) {
  const [hasMounted, setHasMounted] = useState(false)
  const config = useMapProviderConfig()

  useEffect(() => {
    setHasMounted(true)
    void syncMapProviderConfigFromServer()
  }, [])

  if (!hasMounted) {
    return (
      <div
        className={[
          'flex w-full items-center justify-center bg-slate-100 text-sm font-medium text-slate-500 dark:bg-[#0B111E] dark:text-slate-400',
          props.heightClassName ?? 'h-[22.5rem]',
        ].join(' ')}
        role="status"
      >
        Initializing map provider…
      </div>
    )
  }

  const resolution = resolveActiveMapEngine(config)

  if (resolution.engine === 'google') {
    return (
      <DynamicGoogleMapCanvas
        {...props}
        ref={ref}
        apiKeyOverride={resolution.effectiveApiKey}
        onLoadError={(message) => {
          reportGoogleMapsRuntimeError(message)
        }}
      />
    )
  }

  return <DynamicLeafletMapCanvas {...props} ref={ref} />
})
