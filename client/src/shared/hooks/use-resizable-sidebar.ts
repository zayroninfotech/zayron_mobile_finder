'use client'

import { useCallback, useEffect, useState } from 'react'
import { broadcastTabEvent, useTabSync } from '@/shared/services/tab-sync-channel'

export interface UseResizableSidebarOptions {
  storageKey: string
  defaultWidthRem?: number
  minWidthRem?: number
  maxWidthRem?: number
}

function clampRem(value: number, minRem: number, maxRem: number): number {
  const clamped = Math.min(maxRem, Math.max(minRem, value))
  return Math.round(clamped * 100) / 100
}

function getRootFontSize(): number {
  if (typeof window === 'undefined') return 16
  const parsed = parseFloat(window.getComputedStyle(document.documentElement).fontSize)
  return Number.isFinite(parsed) && parsed > 0 ? parsed : 16
}

export function useResizableSidebar({
  storageKey,
  defaultWidthRem = 16,
  minWidthRem = 12.5,
  maxWidthRem = 23.75,
}: UseResizableSidebarOptions) {
  const [widthRem, setWidthRem] = useState<number>(defaultWidthRem)
  const [isResizing, setIsResizing] = useState(false)

  useEffect(() => {
    try {
      const stored = window.localStorage.getItem(storageKey)
      if (stored) {
        const parsed = Number(stored)
        if (Number.isFinite(parsed) && parsed > 0) {
          // Gracefully migrate any legacy pixel value (> 60) into rem
          const normalized = parsed > 60 ? parsed / getRootFontSize() : parsed
          setWidthRem(clampRem(normalized, minWidthRem, maxWidthRem))
        }
      }
    } catch {
      // Ignore storage access errors
    }
  }, [storageKey, minWidthRem, maxWidthRem])

  useTabSync((event, meta) => {
    if (!meta.isRemote) return
    if (event.type === 'sidebar.width_changed' && event.storageKey === storageKey) {
      setWidthRem(clampRem(event.widthRem, minWidthRem, maxWidthRem))
    }
  })

  const persistWidth = useCallback(
    (nextRem: number) => {
      try {
        window.localStorage.setItem(storageKey, String(nextRem))
      } catch {
        // Ignore storage access errors
      }
      broadcastTabEvent({
        type: 'sidebar.width_changed',
        storageKey,
        widthRem: nextRem,
      })
    },
    [storageKey],
  )

  const stepWidth = useCallback(
    (deltaRem: number) => {
      setWidthRem((prev) => {
        const clamped = clampRem(prev + deltaRem, minWidthRem, maxWidthRem)
        persistWidth(clamped)
        return clamped
      })
    },
    [minWidthRem, maxWidthRem, persistWidth],
  )

  const resetWidth = useCallback(() => {
    const reset = clampRem(defaultWidthRem, minWidthRem, maxWidthRem)
    setWidthRem(reset)
    persistWidth(reset)
  }, [defaultWidthRem, minWidthRem, maxWidthRem, persistWidth])

  const startResize = useCallback(
    (event: React.PointerEvent<HTMLElement>) => {
      if (event.button !== 0 && event.pointerType === 'mouse') return
      event.preventDefault()

      const startX = event.clientX
      const rootPx = getRootFontSize()
      const startRem = widthRem
      let latestRem = startRem
      let didDrag = false

      const handlePointerMove = (moveEvent: PointerEvent) => {
        const deltaPx = moveEvent.clientX - startX
        if (!didDrag && Math.abs(deltaPx) < 3) return
        if (!didDrag) {
          didDrag = true
          setIsResizing(true)
          document.body.style.cursor = 'col-resize'
          document.body.style.userSelect = 'none'
        }
        latestRem = clampRem(startRem + deltaPx / rootPx, minWidthRem, maxWidthRem)
        setWidthRem(latestRem)
      }

      const stopResize = () => {
        window.removeEventListener('pointermove', handlePointerMove)
        window.removeEventListener('pointerup', stopResize)
        window.removeEventListener('pointercancel', stopResize)
        if (didDrag) {
          document.body.style.cursor = ''
          document.body.style.userSelect = ''
          setIsResizing(false)
          persistWidth(latestRem)
        }
      }

      window.addEventListener('pointermove', handlePointerMove)
      window.addEventListener('pointerup', stopResize)
      window.addEventListener('pointercancel', stopResize)
    },
    [widthRem, minWidthRem, maxWidthRem, persistWidth],
  )

  return {
    widthRem,
    minWidthRem,
    maxWidthRem,
    isResizing,
    startResize,
    stepWidth,
    resetWidth,
  }
}
