"use client";

import React, { createContext, useContext, useMemo } from"react";
import {
  ToastProvider as ShadcnToastProvider,
  type ToastTone,
} from"@/components/ui/toast";
import { triggerStackedToast } from"@/components/ui/stacked-toast";

export type { ToastTone };

export interface NotifyOptions {
  tone?: ToastTone;
  durationMs?: number;
}

interface NotifyContextValue {
  success: (title: string, description?: string, options?: NotifyOptions) => void;
  error: (title: string, description?: string, options?: NotifyOptions) => void;
  info: (title: string, description?: string, options?: NotifyOptions) => void;
}

const noop = () => {};
const ToastContext = createContext<NotifyContextValue>({
  success: noop,
  error: noop,
  info: noop,
});

export function ToastProvider({ children }: { children: React.ReactNode }) {
  const value = useMemo<NotifyContextValue>(
    () => ({
      success: (title, description, options) => {
        triggerStackedToast({
          type:"success",
          title,
          description,
          tone: options?.tone,
          durationMs: options?.durationMs,
        });
      },
      error: (title, description, options) => {
        triggerStackedToast({
          type:"error",
          title,
          description,
          tone: options?.tone,
          durationMs: options?.durationMs,
        });
      },
      info: (title, description, options) => {
        triggerStackedToast({
          type:"info",
          title,
          description,
          tone: options?.tone,
          durationMs: options?.durationMs,
        });
      },
    }),
    [],
  );

  return (
    <ToastContext.Provider value={value}>
      <ShadcnToastProvider limit={5} position="bottom-right">
        {children}
      </ShadcnToastProvider>
    </ToastContext.Provider>
  );
}

export function useNotify(): NotifyContextValue {
  return useContext(ToastContext);
}
