// # DynamicBannerCard Component
// Display dynamic banner from SuperAdmin

import type { Banner } from '@/shared/types/banner.types'

interface DynamicBannerCardProps {
  banner: Banner | null
  onDismiss?: () => void
}

export function DynamicBannerCard({ banner, onDismiss }: DynamicBannerCardProps) {
  if (!banner?.is_active) return null

  const style = {
    backgroundColor: banner.background_color,
    color: banner.text_color,
  } as React.CSSProperties

  return (
    <div
      style={style}
      className="px-4 py-3 flex items-center justify-between gap-4"
      role="alert"
    >
      <div className="flex-1">
        <h3 className="font-semibold">{banner.title}</h3>
        <p className="text-sm opacity-90">{banner.message}</p>
      </div>
      {onDismiss && (
        <button
          onClick={onDismiss}
          className="flex-shrink-0 p-1 rounded hover:bg-black/10 transition-colors"
          aria-label="Dismiss banner"
        >
          <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
          </svg>
        </button>
      )}
    </div>
  )
}
