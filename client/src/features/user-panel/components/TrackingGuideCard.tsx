'use client'

import { useEffect, useState } from 'react'
import { Radio, X } from 'lucide-react'

interface TrackingGuideCardProps {
  compact?: boolean
  storageKey?: string
}

const STEPS = [
  {
    step: 'STEP 01',
    title: 'Register Device & Copy Code',
    description:
      'Enroll your device to generate a unique ZF-XXXX-XX pairing code and shareable link.',
  },
  {
    step: 'STEP 02',
    title: 'Open /track on Target Browser',
    description:
      'Visit /track on the target device browser, enter the pairing code, and tap Start Live Tracking.',
  },
  {
    step: 'STEP 03',
    title: 'Keep Tab Open for GPS & Ring',
    description:
      'Keep the tracker tab open to stream live GPS fixes, heartbeats, and instant 2.4 kHz remote ring alerts.',
  },
] as const

export function TrackingGuideCard({
  compact = false,
  storageKey = 'zf-user-guide-dismissed',
}: TrackingGuideCardProps) {
  const [dismissed, setDismissed] = useState(false)

  useEffect(() => {
    try {
      if (sessionStorage.getItem(storageKey) === '1') {
        setDismissed(true)
      }
    } catch {
      // Ignore storage access issues
    }
  }, [storageKey])

  if (dismissed) return null

  const handleDismiss = () => {
    setDismissed(true)
    try {
      sessionStorage.setItem(storageKey, '1')
    } catch {
      // Ignore storage access issues
    }
  }

  return (
    <section
      aria-label="3-Step Live Web Tracking Guide"
      className="rounded-xl border border-slate-200/90 bg-white p-4 shadow-2xs dark:border-slate-800 dark:bg-[#0F1623] sm:p-5"
    >
      <div className="flex items-start justify-between gap-3">
        <div className="flex items-start gap-3">
          <span className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-indigo-50 text-[#4E45DC] dark:bg-indigo-950/60 dark:text-indigo-300">
            <Radio className="h-4 w-4" />
          </span>
          <div>
            <h2 className="text-base font-semibold text-slate-900 dark:text-white">
              3-Step Live Web Tracking Guide
            </h2>
            <p className="mt-0.5 text-sm text-slate-500 dark:text-slate-400">
              Pair any phone, tablet, or laptop browser in seconds with zero native app install.
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={handleDismiss}
          aria-label="Dismiss guide"
          className="cursor-pointer rounded-md p-1 text-slate-400 transition-colors hover:bg-slate-100 hover:text-slate-700 dark:hover:bg-slate-800 dark:hover:text-slate-200"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      <div
        className={[
          'mt-4 grid gap-3',
          compact ? 'grid-cols-1 sm:grid-cols-3' : 'grid-cols-1 md:grid-cols-3',
        ].join(' ')}
      >
        {STEPS.map((item) => (
          <div
            key={item.step}
            className="rounded-lg border border-slate-200/80 bg-slate-50/70 p-3 dark:border-slate-800 dark:bg-slate-900/50"
          >
            <p className="text-xs font-bold tracking-wider text-[#4E45DC] dark:text-indigo-400">
              {item.step}
            </p>
            <h3 className="mt-1 text-sm font-semibold text-slate-900 dark:text-white">
              {item.title}
            </h3>
            <p className="mt-1 text-xs leading-relaxed text-slate-500 dark:text-slate-400">
              {item.description}
            </p>
          </div>
        ))}
      </div>
    </section>
  )
}
