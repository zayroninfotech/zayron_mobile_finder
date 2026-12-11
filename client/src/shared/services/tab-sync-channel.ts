'use client'

import { useEffect, useRef } from 'react'
import type { SuperAdminDashboardSnapshot } from '@/features/superadmin-panel/services/sa-dashboard-api'
import type { User } from '@/shared/types/auth.types'
import type { Device } from '@/shared/types/device.types'
import type { LocationUpdate } from '@/shared/types/location.types'
import type { UserDevice } from '@/shared/types/user.types'
import type { MapProviderConfig } from './map-provider-config'

const CHANNEL_NAME = 'zayrofinder-tab-sync-v1'

export type TabSyncEvent =
  | {
      type: 'theme.changed'
      scope?: 'app' | 'user' | 'superadmin'
      isDark: boolean
    }
  | {
      type: 'sidebar.width_changed'
      storageKey: string
      widthRem: number
    }
  | {
      type: 'auth.logout'
      scope: 'user' | 'superadmin'
    }
  | {
      type: 'user.profile_updated'
      profile: User
    }
  | {
      type: 'user.device_enrolled'
      device: UserDevice
      rawDevice: Device
    }
  | {
      type: 'user.device_ringed'
      deviceId: string
      deviceName: string
      dispatched: boolean
      message: string
    }
  | {
      type: 'user.location_captured'
      location: LocationUpdate
      optimisticId?: string
    }
  | {
      type: 'user.location_reconciled'
      optimisticId: string
      location: LocationUpdate
    }
  | {
      type: 'user.location_cleared'
      cleared: number
    }
  | {
      type: 'sa.user_status_changed'
      userId: string
      isActive: boolean
      email: string
      reverted?: boolean
    }
  | {
      type: 'sa.profile_updated'
      account: User
    }
  | {
      type: 'sa.location_captured'
      targetUserId?: string
      location: LocationUpdate
      optimisticId?: string
    }
  | {
      type: 'sa.location_reconciled'
      targetUserId?: string
      optimisticId: string
      location: LocationUpdate
    }
  | {
      type: 'sa.location_cleared'
      targetUserId?: string
      cleared: number
    }
  | {
      type: 'sa.snapshot_synced'
      snapshot: SuperAdminDashboardSnapshot
      devices: Device[]
    }
  | {
      type: 'sa.rate_limit_synced'
      rateLimitUntil: number
    }
  | {
      type: 'location.permission_synced'
      role: 'USER' | 'SUPERADMIN'
      captureStatus?: string
      consented?: boolean
      allowForever?: boolean
    }
  | {
      type: 'map.config_changed'
      config: MapProviderConfig
    }

type TabEnvelope = {
  senderTabId: string
  timestamp: number
  payload: TabSyncEvent
}

export type TabSyncMeta = {
  isRemote: boolean
}

type TabSubscriber = (event: TabSyncEvent, meta: TabSyncMeta) => void

const TAB_ID =
  typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
    ? crypto.randomUUID()
    : `tab_${Date.now()}_${Math.random().toString(36).slice(2, 10)}`

let sharedChannel: BroadcastChannel | null = null
const localSubscribers = new Set<TabSubscriber>()

function ensureChannel(): BroadcastChannel | null {
  if (typeof window === 'undefined' || typeof BroadcastChannel === 'undefined') {
    return null
  }
  if (!sharedChannel) {
    sharedChannel = new BroadcastChannel(CHANNEL_NAME)
    sharedChannel.onmessage = (message: MessageEvent<TabEnvelope>) => {
      const envelope = message.data
      if (!envelope || envelope.senderTabId === TAB_ID || !envelope.payload) {
        return
      }
      localSubscribers.forEach((listener) => {
        try {
          listener(envelope.payload, { isRemote: true })
        } catch {
          // Keep remaining tab subscribers healthy
        }
      })
    }
  }
  return sharedChannel
}

/**
 * Delivers an update immediately across all open browser tabs via BroadcastChannel
 * (zero server round-trip), and also notifies sibling views in the current tab.
 */
export function broadcastTabEvent(event: TabSyncEvent): void {
  const channel = ensureChannel()
  const envelope: TabEnvelope = {
    senderTabId: TAB_ID,
    timestamp: Date.now(),
    payload: event,
  }
  try {
    channel?.postMessage(envelope)
  } catch {
    // Fallback cleanly if structured clone rejects an unexpected field
  }

  localSubscribers.forEach((listener) => {
    try {
      listener(event, { isRemote: false })
    } catch {
      // Keep remaining listeners healthy
    }
  })
}

export function subscribeTabEvents(listener: TabSubscriber): () => void {
  ensureChannel()
  localSubscribers.add(listener)
  return () => {
    localSubscribers.delete(listener)
  }
}

export function useTabSync(
  handler: (event: TabSyncEvent, meta: TabSyncMeta) => void,
): void {
  const handlerRef = useRef(handler)
  handlerRef.current = handler

  useEffect(() => {
    return subscribeTabEvents((event, meta) => {
      handlerRef.current(event, meta)
    })
  }, [])
}
