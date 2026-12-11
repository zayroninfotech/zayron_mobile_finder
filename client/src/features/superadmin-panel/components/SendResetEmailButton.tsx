'use client'

import { useEffect, useState } from 'react'
import { Mail } from 'lucide-react'
import { Button } from '@/components/ui/button'
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from '@/components/ui/tooltip'

export interface SendResetEmailButtonProps {
  isAdmin: boolean
  isSending: boolean
  userEmail: string
  cooldownSeconds?: number
  syncedAtPerfMs?: number
  onSend: () => void
}

function computeRemainingSeconds(
  cooldownSeconds: number,
  syncedAtPerfMs: number,
): number {
  if (cooldownSeconds <= 0 || syncedAtPerfMs <= 0) return 0
  if (typeof performance === 'undefined') return cooldownSeconds
  const deadlinePerfMs = syncedAtPerfMs + cooldownSeconds * 1000
  return Math.max(0, Math.ceil((deadlinePerfMs - performance.now()) / 1000))
}

export function formatCooldownTooltip(remainingSeconds: number): string {
  if (remainingSeconds >= 60) {
    const minutes = Math.ceil(remainingSeconds / 60)
    return minutes === 1 ? 'Enable in 1 minute' : `Enable in ${minutes} minutes`
  }
  if (remainingSeconds === 1) {
    return 'Enable in 1 second'
  }
  return `Enable in ${Math.max(1, remainingSeconds)} second(s)`
}

export function SendResetEmailButton({
  isAdmin,
  isSending,
  userEmail,
  cooldownSeconds = 0,
  syncedAtPerfMs = 0,
  onSend,
}: SendResetEmailButtonProps) {
  const [remainingSeconds, setRemainingSeconds] = useState(() =>
    isAdmin ? 0 : computeRemainingSeconds(cooldownSeconds, syncedAtPerfMs),
  )

  useEffect(() => {
    if (isAdmin) {
      setRemainingSeconds(0)
      return
    }
    const update = () => {
      const next = computeRemainingSeconds(cooldownSeconds, syncedAtPerfMs)
      setRemainingSeconds(next)
      return next
    }
    const initial = update()
    if (initial <= 0) return

    const interval = setInterval(() => {
      if (update() <= 0) {
        clearInterval(interval)
      }
    }, 1000)

    return () => clearInterval(interval)
  }, [cooldownSeconds, isAdmin, syncedAtPerfMs])

  const isCoolingDown = !isAdmin && remainingSeconds > 0
  const isDisabled = isAdmin || isSending || isCoolingDown

  const buttonLabel = isSending
    ? 'Sending…'
    : isCoolingDown
      ? 'Email Sent'
      : 'Send Email'

  const buttonElement = (
    <Button
      type="button"
      variant="outline"
      size="sm"
      disabled={isDisabled}
      aria-label={
        isCoolingDown
          ? `Email Sent, ${formatCooldownTooltip(remainingSeconds)}`
          : isAdmin
            ? `Send Email disabled for ${userEmail}`
            : `Send password reset OTP to ${userEmail}`
      }
      onClick={() => {
        if (!isDisabled) onSend()
      }}
      className={[
        'h-auto gap-1.5 whitespace-nowrap rounded-lg px-3 py-1.5 text-xs font-semibold shadow-none transition-colors',
        isAdmin || isCoolingDown
          ? 'cursor-not-allowed border-slate-300 bg-slate-200 text-slate-500 opacity-100 hover:bg-slate-200 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-400 dark:hover:bg-slate-800'
          : 'cursor-pointer border-indigo-300 bg-indigo-50 text-indigo-700 hover:bg-indigo-100 disabled:opacity-50 dark:border-indigo-500/30 dark:bg-indigo-950/40 dark:text-indigo-300 dark:hover:bg-indigo-900/40',
      ].join(' ')}
    >
      <Mail className="h-3 w-3" />
      <span>{buttonLabel}</span>
    </Button>
  )

  if (!isCoolingDown && !isAdmin) {
    return buttonElement
  }

  return (
    <Tooltip>
      <TooltipTrigger render={<span className="inline-block w-fit">{buttonElement}</span>} />
      <TooltipContent side="top">
        <p>
          {isAdmin
            ? 'Password reset emails are disabled for SuperAdmin accounts'
            : formatCooldownTooltip(remainingSeconds)}
        </p>
      </TooltipContent>
    </Tooltip>
  )
}
