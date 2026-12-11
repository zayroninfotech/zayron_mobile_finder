"use client";

import { Button } from"@/components/ui/button";
import {
  toast,
  ToastProvider as StackedToastProvider,
  type ToastTone,
} from"@/components/ui/toast";

export interface StackedToastOptions {
  title: string;
  description?: string;
  type?:"info" |"success" |"error" |"warning" |"loading";
  tone?: ToastTone;
  durationMs?: number;
  actionLabel?: string;
  onAction?: (toastId: string) => void;
}

/**
 * Reusable helper & component layer built on `@/components/ui/toast`.
 * Handles same-message card stacking (up to 5 cards, oldest in back, newest in front)
 * with 1-second sequential dismissal.
 */
export function triggerStackedToast({
  title,
  description,
  type ="info",
  tone ="default",
  durationMs,
  actionLabel,
  onAction,
}: StackedToastOptions): string {
  const id = toast.add({
    type,
    title,
    description,
    timeout: durationMs,
    data: { tone },
    actionProps: actionLabel
      ? {
          children: actionLabel,
          onClick() {
            if (onAction) {
              onAction(id);
            } else {
              toast.close(id);
            }
          },
        }
      : undefined,
  });
  return id;
}

export function ToastDemo() {
  function showToast() {
    const id = toast.add({
      title:"Event created",
      description:"Sunday, December 3 at 9:00 AM",
      actionProps: {
        children:"Undo",
        onClick() {
          toast.close(id);
        },
      },
    });
  }

  return (
    <Button variant="outline" onClick={showToast}>
      Show Toast
    </Button>
  );
}

export { toast, StackedToastProvider };
