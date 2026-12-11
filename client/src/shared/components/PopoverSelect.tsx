'use client'

import { useState } from 'react'
import { Popover } from '@base-ui/react/popover'
import { Check, ChevronDown } from 'lucide-react'

export interface PopoverSelectOption<T extends string = string> {
  value: T
  label: string
}

interface PopoverSelectProps<T extends string = string> {
  id?: string
  ariaLabel: string
  value: T
  options: readonly PopoverSelectOption<T>[]
  onChange: (value: T) => void
  variant?: 'user' | 'superadmin'
  placeholder?: string
  className?: string
  triggerClassName?: string
  align?: 'start' | 'end'
}

export function PopoverSelect<T extends string = string>({
  id,
  ariaLabel,
  value,
  options,
  onChange,
  variant = 'superadmin',
  placeholder = 'Select…',
  className = '',
  triggerClassName = '',
  align = 'end',
}: PopoverSelectProps<T>) {
  const isSuperAdmin = variant === 'superadmin'
  const [isOpen, setIsOpen] = useState(false)
  const selectedOption = options.find((opt) => opt.value === value)
  const displayLabel = selectedOption?.label ?? placeholder

  return (
    <Popover.Root open={isOpen} onOpenChange={setIsOpen}>
      <Popover.Trigger
        id={id}
        type="button"
        aria-label={ariaLabel}
        aria-haspopup="listbox"
        className={[
          'group inline-flex cursor-pointer items-center justify-between gap-2.5 rounded-full border py-2 pl-3.5 pr-3 text-sm font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2',
          isSuperAdmin
            ? 'border-amber-500/30 bg-white text-slate-800 hover:bg-slate-50 focus-visible:ring-[#F59E0B] dark:bg-[#0D131F] dark:text-slate-100 dark:hover:bg-slate-800'
            : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50 focus-visible:ring-[#4E45DC] dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100 dark:hover:bg-slate-800',
          triggerClassName,
        ].join(' ')}
      >
        <span className="truncate">{displayLabel}</span>
        <ChevronDown
          aria-hidden="true"
          className="h-4 w-4 shrink-0 text-slate-400 transition-transform group-data-[popup-open]:rotate-180"
        />
      </Popover.Trigger>

      <Popover.Portal>
        <Popover.Positioner
          side="bottom"
          align={align}
          sideOffset={8}
          collisionPadding={12}
          className="z-[70]"
        >
          <Popover.Popup
            initialFocus={(openType) => openType === 'keyboard'}
            className={[
              'min-w-[12.5rem] max-w-[min(22rem,calc(100vw-1.5rem))] max-h-72 overflow-y-auto rounded-2xl border p-2 space-y-1 shadow-2xl outline-none',
              isSuperAdmin
                ? 'border-amber-500/25 bg-white text-slate-900 dark:bg-[#11151D] dark:text-slate-100'
                : 'border-slate-200 bg-white text-slate-900 dark:border-slate-700 dark:bg-[#111722] dark:text-slate-100',
              className,
            ].join(' ')}
          >
            <div role="listbox" aria-label={ariaLabel} className="space-y-1">
              {options.map((option) => {
                const selected = option.value === value
                return (
                  <Popover.Close
                    key={option.value}
                    type="button"
                    role="option"
                    aria-selected={selected}
                    onClick={() => {
                      onChange(option.value)
                    }}
                    className={[
                      'flex h-10 w-full cursor-pointer items-center justify-between gap-3 rounded-xl px-3 text-left text-sm transition-colors',
                      selected
                        ? isSuperAdmin
                          ? 'bg-amber-500/15 font-semibold text-amber-800 dark:text-[#F59E0B]'
                          : 'bg-indigo-50 font-semibold text-[#4E45DC] dark:bg-indigo-950/60 dark:text-indigo-300'
                        : 'font-medium text-slate-700 hover:bg-slate-100 hover:text-slate-900 dark:text-slate-200 dark:hover:bg-slate-800 dark:hover:text-white',
                    ].join(' ')}
                  >
                    <span className="truncate">{option.label}</span>
                    {selected ? (
                      <Check
                        aria-hidden="true"
                        className={[
                          'h-4 w-4 shrink-0',
                          isSuperAdmin
                            ? 'text-amber-600 dark:text-[#F59E0B]'
                            : 'text-[#4E45DC] dark:text-indigo-300',
                        ].join(' ')}
                      />
                    ) : null}
                  </Popover.Close>
                )
              })}
            </div>
          </Popover.Popup>
        </Popover.Positioner>
      </Popover.Portal>
    </Popover.Root>
  )
}
