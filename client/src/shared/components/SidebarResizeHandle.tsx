'use client'

import React from 'react'

interface SidebarResizeHandleProps {
  widthRem: number
  minWidthRem: number
  maxWidthRem: number
  isResizing: boolean
  accent?: 'indigo' | 'gold'
  onPointerDown: (event: React.PointerEvent<HTMLDivElement>) => void
  onStepDelta?: (deltaRem: number) => void
  onDoubleClick?: () => void
}

export function SidebarResizeHandle({
  widthRem,
  minWidthRem,
  maxWidthRem,
  isResizing,
  accent = 'indigo',
  onPointerDown,
  onStepDelta,
  onDoubleClick,
}: SidebarResizeHandleProps) {
  const activeBarClass =
    accent === 'gold'
      ? isResizing
        ? 'bg-[#F59E0B]'
        : 'bg-transparent group-hover/resize:bg-[#F59E0B]/75'
      : isResizing
        ? 'bg-[#4E45DC]'
        : 'bg-transparent group-hover/resize:bg-[#4E45DC]/75'

  return (
    <div
      role="separator"
      aria-orientation="vertical"
      aria-label="Resize sidebar horizontally"
      aria-valuemin={minWidthRem}
      aria-valuemax={maxWidthRem}
      aria-valuenow={widthRem}
      tabIndex={0}
      data-testid="sidebar-resize-handle"
      title="Drag horizontally to resize sidebar (double-click to reset)"
      onPointerDown={onPointerDown}
      onDoubleClick={onDoubleClick}
      onKeyDown={(e) => {
        if (!onStepDelta) return
        if (e.key === 'ArrowRight') {
          e.preventDefault()
          onStepDelta(1)
        } else if (e.key === 'ArrowLeft') {
          e.preventDefault()
          onStepDelta(-1)
        }
      }}
      className="group/resize absolute inset-y-0 right-0 z-50 hidden w-2.5 translate-x-1/2 cursor-col-resize select-none touch-none items-center justify-center focus:outline-none lg:flex"
    >
      <span
        aria-hidden="true"
        className={[
          'h-full w-[0.1875rem] rounded-full transition-colors duration-150',
          activeBarClass,
        ].join(' ')}
      />
    </div>
  )
}
