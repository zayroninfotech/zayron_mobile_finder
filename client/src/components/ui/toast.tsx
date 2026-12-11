"use client";

import { Toast } from"@base-ui/react/toast";
import {
  CircleAlertIcon,
  CircleCheckIcon,
  InfoIcon,
  LoaderCircleIcon,
  TriangleAlertIcon,
  XIcon,
} from"lucide-react";
import type React from"react";
import { cn } from"@/lib/utils";
import { buttonVariants } from"@/components/ui/button";

const MAX_DUPLICATE_CARDS = 5;
const DEFAULT_SINGLE_TIMEOUT_MS = 5000;
const STACK_PEEL_INTERVAL_MS = 1000;

const TOAST_ICONS = {
  error: CircleAlertIcon,
  info: InfoIcon,
  loading: LoaderCircleIcon,
  success: CircleCheckIcon,
  warning: TriangleAlertIcon,
} as const;

type SwipeDirection ="up" |"down" |"left" |"right";

export type ToastTone ="default" |"user" |"superadmin";

export type ToastData = {
  rootProps?: Omit<
    React.ComponentProps<typeof Toast.Root>,
   "children" |"className" |"swipeDirection" |"toast"
  >;
  tooltipStyle?: boolean;
  tone?: ToastTone;
  messageKey?: string;
};

export const toastManager: ReturnType<typeof Toast.createToastManager> =
  Toast.createToastManager();

export const anchoredToastManager: ReturnType<typeof Toast.createToastManager> =
  Toast.createToastManager();

type ToastAddOptions = Parameters<typeof toastManager.add>[0];

interface MessageStackState {
  ids: string[];
  isBurst: boolean;
  peelTimer: ReturnType<typeof setInterval> | null;
  singleTimer: ReturnType<typeof setTimeout> | null;
}

const messageStacks = new Map<string, MessageStackState>();

function buildMessageKey(options: ToastAddOptions): string {
  const titleText = typeof options.title ==="string" ? options.title : String(options.title ??"");
  const descText =
    typeof options.description ==="string"
      ? options.description
      : String(options.description ??"");
  return `${options.type ??"default"}::${titleText}::${descText}`;
}

function cleanupStackIfEmpty(messageKey: string, stack: MessageStackState) {
  if (stack.ids.length > 0) return;
  if (stack.peelTimer) {
    clearInterval(stack.peelTimer);
    stack.peelTimer = null;
  }
  if (stack.singleTimer) {
    clearTimeout(stack.singleTimer);
    stack.singleTimer = null;
  }
  messageStacks.delete(messageKey);
}

function removeToastFromStack(messageKey: string, id: string) {
  const stack = messageStacks.get(messageKey);
  if (!stack) return;
  stack.ids = stack.ids.filter((item) => item !== id);
  cleanupStackIfEmpty(messageKey, stack);
}

function startBurstPeelTimer(messageKey: string, stack: MessageStackState) {
  if (stack.singleTimer) {
    clearTimeout(stack.singleTimer);
    stack.singleTimer = null;
  }
  if (stack.peelTimer) return;

  stack.peelTimer = setInterval(() => {
    const oldestId = stack.ids.shift();
    if (oldestId) {
      toastManager.close(oldestId);
    }
    if (stack.ids.length === 0) {
      cleanupStackIfEmpty(messageKey, stack);
    }
  }, STACK_PEEL_INTERVAL_MS);
}

/**
 * Programmatic shadcn/Base UI toast API supporting:
 * - Same-message card deck stacking (max 5 cards, oldest at most back, newest in front)
 * - 1-second one-by-one card dismissal for stacked duplicates
 * - Standard 5-second auto-dismiss for single notifications
 */
export const toast = {
  add(options: ToastAddOptions): string {
    const messageKey = buildMessageKey(options);
    let stack = messageStacks.get(messageKey);
    if (!stack) {
      stack = { ids: [], isBurst: false, peelTimer: null, singleTimer: null };
      messageStacks.set(messageKey, stack);
    }

    // Keep at most 5 cards in the same-message deck
    while (stack.ids.length >= MAX_DUPLICATE_CARDS) {
      const oldestId = stack.ids.shift();
      if (oldestId) {
        toastManager.close(oldestId);
      }
    }

    const existingData = (options.data ?? {}) as ToastData;
    const requestedTimeout = options.timeout ?? DEFAULT_SINGLE_TIMEOUT_MS;
    let assignedId ="";

    assignedId = toastManager.add({
      ...options,
      timeout: 0,
      data: {
        ...existingData,
        messageKey,
      },
      onRemove() {
        removeToastFromStack(messageKey, assignedId);
        options.onRemove?.();
      },
    });

    stack.ids.push(assignedId);

    if (stack.ids.length === 1 && !stack.isBurst) {
      if (requestedTimeout > 0) {
        stack.singleTimer = setTimeout(() => {
          toastManager.close(assignedId);
        }, requestedTimeout);
      }
    } else {
      stack.isBurst = true;
      startBurstPeelTimer(messageKey, stack);
    }

    return assignedId;
  },

  close(id: string): void {
    toastManager.close(id);
  },

  update: toastManager.update.bind(toastManager),
  promise: toastManager.promise.bind(toastManager),
};

function getSwipeDirection(position: ToastPosition): SwipeDirection[] {
  const verticalDirection: SwipeDirection = position.startsWith("top")
    ?"up"
    :"down";

  if (position.includes("center")) {
    return [verticalDirection];
  }

  if (position.includes("left")) {
    return ["left", verticalDirection];
  }

  return ["right", verticalDirection];
}

function toastToneClass(type?: string, tone?: ToastTone): string {
  if (type ==="error") {
    return"border-rose-500/60 bg-rose-600 text-white shadow-rose-950/35";
  }
  if (tone ==="superadmin") {
    return"border-amber-600 bg-[#F59E0B] text-[#090D16] shadow-amber-500/30";
  }
  if (tone ==="user" || type ==="success") {
    return"border-blue-700 bg-blue-600 text-white shadow-blue-900/30";
  }
  return"border-slate-200 dark:border-slate-700/90 bg-white dark:bg-[#0F172A] text-slate-900 dark:text-slate-100 shadow-slate-950/20";
}

function iconColorClass(type?: string, tone?: ToastTone): string {
  if (type ==="error" || tone ==="user" || type ==="success") {
    return"text-white";
  }
  if (tone ==="superadmin") {
    return"text-[#090D16]";
  }
  if (type ==="warning") {
    return"text-amber-500";
  }
  return"text-indigo-500 dark:text-indigo-400";
}

function descriptionColorClass(type?: string, tone?: ToastTone): string {
  if (type ==="error" || tone ==="user" || type ==="success") {
    return"text-white/90";
  }
  if (tone ==="superadmin") {
    return"text-[#090D16]/85";
  }
  return"text-slate-600 dark:text-slate-300";
}

function upsertReplayClassName(toastItem: {
  type?: string;
  updateKey?: number;
}): string | undefined {
  const k = toastItem.updateKey ?? 0;
  if (k <= 0) return undefined;
  const isEven = k % 2 === 0;
  if (toastItem.type ==="error") {
    return isEven
      ?"animate-toast-error-even motion-reduce:animate-none"
      :"animate-toast-error-odd motion-reduce:animate-none";
  }
  return isEven
    ?"animate-toast-success-even motion-reduce:animate-none"
    :"animate-toast-success-odd motion-reduce:animate-none";
}

function Toasts({
  position,
  portalProps,
}: {
  position: ToastPosition;
  portalProps?: React.ComponentProps<typeof Toast.Portal>;
}): React.ReactElement {
  const { toasts } = Toast.useToastManager();
  const swipeDirection = getSwipeDirection(position);

  const messageCounts = new Map<string, number>();
  for (const t of toasts) {
    const key = ((t.data as ToastData | undefined)?.messageKey) ?? `${t.type ??""}::${t.title ??""}`;
    messageCounts.set(key, (messageCounts.get(key) ?? 0) + 1);
  }

  return (
    <Toast.Portal data-slot="toast-portal" {...portalProps}>
      <Toast.Viewport
        className={cn(
         "fixed z-[2000] mx-auto flex w-[calc(100%-var(--toast-inset)*2)] max-w-96 [--toast-inset:--spacing(4)] sm:[--toast-inset:--spacing(6)]",
         "data-[position*=top]:top-(--toast-inset)",
         "data-[position*=bottom]:bottom-(--toast-inset)",
         "data-[position*=left]:left-(--toast-inset)",
         "data-[position*=right]:right-(--toast-inset)",
         "data-[position*=center]:left-1/2 data-[position*=center]:-translate-x-1/2",
        )}
        data-position={position}
        data-slot="toast-viewport"
      >
        {toasts.map((toastItem) => {
          const Icon = toastItem.type
            ? TOAST_ICONS[toastItem.type as keyof typeof TOAST_ICONS]
            : null;
          const toastData = toastItem.data as ToastData | undefined;
          const messageKey =
            toastData?.messageKey ?? `${toastItem.type ??""}::${toastItem.title ??""}`;
          const isSameMessageDeck = (messageCounts.get(messageKey) ?? 1) > 1;

          return (
            <Toast.Root
              key={toastItem.id}
              data-grouped={isSameMessageDeck ?"true" : undefined}
              className={cn(
               "group/toast-root absolute z-[calc(9999-var(--toast-index))] h-(--toast-calc-height) w-full select-none rounded-xl border shadow-xl [transition:transform_.35s_cubic-bezier(.22,1,.36,1),opacity_.3s,height_.15s,background-color_.3s]",
                toastToneClass(toastItem.type, toastData?.tone),
               "data-[position*=right]:right-0 data-[position*=right]:left-auto",
               "data-[position*=left]:right-auto data-[position*=left]:left-0",
               "data-[position*=center]:right-0 data-[position*=center]:left-0",
               "data-[position*=top]:top-0 data-[position*=top]:bottom-auto data-[position*=top]:origin-[50%_calc(50%-50%*min(var(--toast-index,0),1))]",
               "data-[position*=bottom]:top-auto data-[position*=bottom]:bottom-0 data-[position*=bottom]:origin-[50%_calc(50%+50%*min(var(--toast-index,0),1))]",
                // Gap fill for pointer hover
               "after:absolute after:left-0 after:h-[calc(var(--toast-gap)+0.0625rem)] after:w-full",
               "data-[position*=top]:after:top-full",
               "data-[position*=bottom]:after:bottom-full",
                // Card deck stacking variables (shows top sliver of back cards behind newest front card)
               "[--toast-calc-height:var(--toast-frontmost-height,var(--toast-height))] [--toast-gap:--spacing(3)] [--toast-peek:0.75rem] [--toast-scale:calc(max(0.76,1-(var(--toast-index)*.045)))] [--toast-shrink:calc(1-var(--toast-scale))]",
               "data-[position*=top]:[--toast-calc-offset-y:calc(var(--toast-offset-y)+var(--toast-index)*var(--toast-gap)+var(--toast-swipe-movement-y))]",
               "data-[position*=bottom]:[--toast-calc-offset-y:calc(var(--toast-offset-y)*-1+var(--toast-index)*var(--toast-gap)*-1+var(--toast-swipe-movement-y))]",
                // Default stacked card position (oldest at most back, newest in front)
               "data-[position*=top]:transform-[translateX(var(--toast-swipe-movement-x))_translateY(calc(var(--toast-swipe-movement-y)+(var(--toast-index)*var(--toast-peek))+(var(--toast-shrink)*var(--toast-calc-height))))_scale(var(--toast-scale))]",
               "data-[position*=bottom]:transform-[translateX(var(--toast-swipe-movement-x))_translateY(calc(var(--toast-swipe-movement-y)-(var(--toast-index)*var(--toast-peek))-(var(--toast-shrink)*var(--toast-calc-height))))_scale(var(--toast-scale))]",
                // Cap visual deck smoothly to limit
               "data-limited:opacity-0",
                // Keep same-message stacks stacked as cards (never expand vertically), allow distinct messages to fan on hover
               "not-data-grouped:data-expanded:h-(--toast-height)",
               "not-data-grouped:data-position:data-expanded:transform-[translateX(var(--toast-swipe-movement-x))_translateY(var(--toast-calc-offset-y))]",
                // Slightly soften cards further back so front card reads sharply while behind card edges peek clearly
               "data-behind:brightness-[0.94] dark:data-behind:brightness-[0.88]",
                // Entry / exit transitions
               "motion-safe:data-[position*=top]:data-starting-style:transform-[translateY(calc(-100%-var(--toast-inset)))]",
               "motion-safe:data-[position*=bottom]:data-starting-style:transform-[translateY(calc(100%+var(--toast-inset)))]",
               "data-ending-style:opacity-0",
               "motion-reduce:data-starting-style:opacity-0 motion-reduce:[transition:opacity_.3s,height_.15s,background-color_.3s]",
               "motion-safe:data-[position*=top]:data-ending-style:not-data-limited:not-data-swipe-direction:transform-[translateY(calc(-100%-var(--toast-inset)))]",
               "motion-safe:data-[position*=bottom]:data-ending-style:not-data-limited:not-data-swipe-direction:transform-[translateY(calc(100%+var(--toast-inset)))]",
                upsertReplayClassName(toastItem),
              )}
              {...toastData?.rootProps}
              data-position={position}
              swipeDirection={swipeDirection}
              toast={toastItem}
            >
              <Toast.Content className="pointer-events-auto flex items-center justify-between gap-2.5 overflow-hidden px-4 py-3 text-sm transition-opacity duration-200">
                <div className="flex min-w-0 flex-1 items-start gap-2.5">
                  {Icon && (
                    <div
                      className="[&>svg]:mt-0.5 [&>svg]:h-4 [&>svg]:w-4 [&_svg]:pointer-events-none [&_svg]:shrink-0"
                      data-slot="toast-icon"
                    >
                      <Icon className={iconColorClass(toastItem.type, toastData?.tone)} />
                    </div>
                  )}

                  <div className="flex min-w-0 flex-1 flex-col gap-0.5">
                    <Toast.Title
                      className="font-bold leading-5 text-current"
                      data-slot="toast-title"
                    />
                    <Toast.Description
                      className={cn(
                       "text-xs leading-4",
                        descriptionColorClass(toastItem.type, toastData?.tone),
                      )}
                      data-slot="toast-description"
                    />
                  </div>
                </div>

                <div className="flex shrink-0 items-center gap-1.5">
                  {toastItem.actionProps && (
                    <Toast.Action
                      className={buttonVariants({ size:"xs" })}
                      data-slot="toast-action"
                    >
                      {toastItem.actionProps.children}
                    </Toast.Action>
                  )}
                  <Toast.Close
                    aria-label="Dismiss notification"
                    className="flex h-6 w-6 cursor-pointer items-center justify-center rounded-md text-current opacity-80 transition hover:bg-black/15 hover:opacity-100"
                    data-slot="toast-close"
                  >
                    <XIcon className="h-4 w-4" />
                  </Toast.Close>
                </div>
              </Toast.Content>
            </Toast.Root>
          );
        })}
      </Toast.Viewport>
    </Toast.Portal>
  );
}

function AnchoredToasts({
  portalProps,
}: {
  portalProps?: React.ComponentProps<typeof Toast.Portal>;
}): React.ReactElement {
  const { toasts } = Toast.useToastManager();

  return (
    <Toast.Portal data-slot="toast-portal-anchored" {...portalProps}>
      <Toast.Viewport className="outline-none" data-slot="toast-viewport-anchored">
        {toasts.map((toastItem) => {
          const Icon = toastItem.type
            ? TOAST_ICONS[toastItem.type as keyof typeof TOAST_ICONS]
            : null;
          const toastData = toastItem.data as ToastData | undefined;
          const tooltipStyle = toastData?.tooltipStyle ?? false;
          const positionerProps = toastItem.positionerProps;

          if (!positionerProps?.anchor) {
            return null;
          }

          return (
            <Toast.Positioner
              key={toastItem.id}
              className="z-[2000] max-w-[min(--spacing(64),var(--available-width))]"
              data-slot="toast-positioner"
              sideOffset={positionerProps.sideOffset ?? 4}
              toast={toastItem}
            >
              <Toast.Root
                className={cn(
                 "relative text-balance border bg-popover text-popover-foreground text-xs transition-[scale,opacity] data-ending-style:opacity-0 data-starting-style:opacity-0",
                  tooltipStyle ?"rounded-md shadow-md/5" :"rounded-lg shadow-lg/5",
                  upsertReplayClassName(toastItem),
                )}
                {...toastData?.rootProps}
                data-slot="toast-popup"
                toast={toastItem}
              >
                {tooltipStyle ? (
                  <Toast.Content className="pointer-events-auto px-2 py-1">
                    <Toast.Title data-slot="toast-title" />
                  </Toast.Content>
                ) : (
                  <Toast.Content className="pointer-events-auto flex items-center justify-between gap-1.5 overflow-hidden px-3.5 py-3 text-sm">
                    <div className="flex gap-2">
                      {Icon && (
                        <div
                          className="[&>svg]:h-4 [&>svg]:w-4 [&_svg]:pointer-events-none [&_svg]:shrink-0"
                          data-slot="toast-icon"
                        >
                          <Icon className={iconColorClass(toastItem.type, toastData?.tone)} />
                        </div>
                      )}
                      <div className="flex flex-col gap-0.5">
                        <Toast.Title className="font-medium" data-slot="toast-title" />
                        <Toast.Description
                          className="text-muted-foreground"
                          data-slot="toast-description"
                        />
                      </div>
                    </div>
                    {toastItem.actionProps && (
                      <Toast.Action
                        className={buttonVariants({ size:"xs" })}
                        data-slot="toast-action"
                      >
                        {toastItem.actionProps.children}
                      </Toast.Action>
                    )}
                  </Toast.Content>
                )}
              </Toast.Root>
            </Toast.Positioner>
          );
        })}
      </Toast.Viewport>
    </Toast.Portal>
  );
}

export type ToastPosition =
  |"top-left"
  |"top-center"
  |"top-right"
  |"bottom-left"
  |"bottom-center"
  |"bottom-right";

export interface ToastProviderProps extends Toast.Provider.Props {
  position?: ToastPosition;
  portalProps?: React.ComponentProps<typeof Toast.Portal>;
}

export function ToastProvider({
  children,
  position ="bottom-right",
  portalProps,
  limit = MAX_DUPLICATE_CARDS,
  ...props
}: ToastProviderProps): React.ReactElement {
  return (
    <Toast.Provider limit={limit} toastManager={toastManager} {...props}>
      {children}
      <Toasts portalProps={portalProps} position={position} />
    </Toast.Provider>
  );
}

export interface AnchoredToastProviderProps extends Toast.Provider.Props {
  portalProps?: React.ComponentProps<typeof Toast.Portal>;
}

export function AnchoredToastProvider({
  children,
  portalProps,
  ...props
}: AnchoredToastProviderProps): React.ReactElement {
  return (
    <Toast.Provider toastManager={anchoredToastManager} {...props}>
      {children}
      <AnchoredToasts portalProps={portalProps} />
    </Toast.Provider>
  );
}

export { Toast as ToastPrimitive };
