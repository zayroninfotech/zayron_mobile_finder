// # BlurredMapPreview Component
// Blurred map background preview

'use client'

export function BlurredMapPreview() {
  return (
    <div className="relative h-96 w-full rounded-2xl overflow-hidden bg-gradient-to-br from-blue-100 to-purple-100">
      <div className="absolute inset-0 bg-[url('data:image/svg+xml,%3Csvg viewBox=%220 0 400 400%22 xmlns=%22http://www.w3.org/2000/svg%22%3E%3Cfilter id=%22noise%22%3E%3CfeTurbulence type=%22fractalNoise%22 baseFrequency=%220.9%22 numOctaves=%224%22 stitchTiles=%22stitch%22/%3E%3C/filter%3E%3Crect width=%22100%25%22 height=%22100%25%22 filter=%22url(%23noise)%22 opacity=%220.1%22/%3E%3C/svg%3E')] opacity-50" />
      <div className="absolute inset-0 flex items-center justify-center">
        <div className="text-center text-white/80">
          <svg className="w-16 h-16 mx-auto mb-4 opacity-50" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M17.657 18.657A8 8 0 016.343 7.343M12 3v18M3 12h18" />
          </svg>
          <p className="text-lg">Live Map Preview</p>
        </div>
      </div>
    </div>
  )
}
