'use client'

import { useEffect, useRef } from 'react'
import {
  geolocationService,
  type GeolocationPosition,
} from '@/shared/services/geolocation-service'
import { userLocationApi } from '@/features/user-panel/services/user-location-api'
import { broadcastTabEvent, useTabSync } from '@/shared/services/tab-sync-channel'

export function LoginLocationConsentPrompt({
  role,
}: {
  role: 'USER' | 'SUPERADMIN'
}) {
  const completedForRoleRef = useRef<string | null>(null)
  const hadConsentedRef = useRef(false)

  useTabSync((event, meta) => {
    if (!meta.isRemote) return
    if (event.type === 'location.permission_synced' && event.role === role) {
      completedForRoleRef.current = role
      if (typeof event.allowForever === 'boolean') {
        hadConsentedRef.current = event.allowForever || Boolean(event.consented)
      }
    }
  })

  useEffect(() => {
    let active = true
    let permStatusRef: PermissionStatus | null = null

    const handleBrowserPermissionChange = async () => {
      if (!permStatusRef || !active) return
      // User clicked "Reset permission" ('prompt') or toggled Location off ('denied')
      // in browser settings after previously granting location permission.
        if (hadConsentedRef.current && permStatusRef.state !== 'granted') {
          hadConsentedRef.current = false
          broadcastTabEvent({
            type: 'location.permission_synced',
            role,
            consented: false,
            allowForever: false,
            captureStatus: 'PERMISSION_DENIED',
          })
          try {
            await userLocationApi.updatePermissionMode({
              role,
              permission_mode: 'browser_disabled',
              browser_disabled: true,
            })
          } catch {
            // Ignore background revoke sync errors
          }
        }
    }

    if (typeof navigator !== 'undefined' && navigator.permissions?.query) {
      void navigator.permissions
        .query({ name: 'geolocation' })
        .then((status) => {
          if (!active) return
          permStatusRef = status
          status.onchange = () => {
            void handleBrowserPermissionChange()
          }
        })
        .catch(() => {})
    }

    if (completedForRoleRef.current === role) {
      return () => {
        active = false
        if (permStatusRef) permStatusRef.onchange = null
      }
    }

    const syncBrowserLocation = async () => {
      try {
        const [current, browserPerm] = await Promise.all([
          userLocationApi.getLoginLocationState(role),
          geolocationService.requestPermission(),
        ])
        if (!active) return

        const permMeta = current.location_permission
        hadConsentedRef.current = Boolean(
          current.consented || permMeta?.allow_forever,
        )

        // If user previously granted permission ("forever" or toggled off in browser settings)
        // and browser now blocks or reset permission -> mark false on server & wait 1 week.
        const wasRevoked =
          browserPerm === 'denied' && hadConsentedRef.current
        const foreverWasReset =
          Boolean(permMeta?.allow_forever) && browserPerm !== 'granted'

        if (wasRevoked || foreverWasReset) {
          hadConsentedRef.current = false
          broadcastTabEvent({
            type: 'location.permission_synced',
            role,
            consented: false,
            allowForever: false,
            captureStatus: 'PERMISSION_DENIED',
          })
          if (current.current_login?.capture_status === 'PENDING') {
            await userLocationApi.captureLoginLocation({
              role,
              consented: false,
              capture_status: 'PERMISSION_DENIED',
              permission_mode: 'browser_disabled',
              browser_disabled: true,
            })
          } else {
            await userLocationApi.updatePermissionMode({
              role,
              permission_mode: 'browser_disabled',
              browser_disabled: true,
            })
          }
          if (active) completedForRoleRef.current = role
          return
        }

        if (!current.current_login) return

        if (current.admin_disabled) {
          if (current.current_login.capture_status === 'PENDING') {
            await userLocationApi.captureLoginLocation({
              role,
              consented: current.consented,
              capture_status: 'RESTRICTED',
            })
          }
          if (active) completedForRoleRef.current = role
          return
        }

        if (current.current_login.capture_status !== 'PENDING') {
          completedForRoleRef.current = role
          return
        }

        const shouldPrompt =
          current.should_prompt_location ?? permMeta?.should_prompt ?? true

        // Server cooldown or active timer says do not prompt yet
        if (!shouldPrompt) {
          if (current.consented && browserPerm === 'granted') {
            try {
              const pos = await geolocationService.getCurrentPosition()
              if (!active) return
              await userLocationApi.captureLoginLocation({
                role,
                consented: true,
                capture_status: 'CAPTURED',
                latitude: Number(pos.latitude.toFixed(7)),
                longitude: Number(pos.longitude.toFixed(7)),
                accuracy_meters: Number.isFinite(pos.accuracy)
                  ? Number(pos.accuracy.toFixed(2))
                  : null,
              })
            } catch {
              // Silent capture failed without interrupting session
            }
          }
          if (active) completedForRoleRef.current = role
          return
        }

        // Only trigger the browser's default location permission prompt
        let position: GeolocationPosition
        try {
          position = await geolocationService.getCurrentPosition()
        } catch (cause) {
          if (!active) return
          const code =
            typeof cause === 'object' &&
            cause !== null &&
            'code' in cause &&
            typeof cause.code === 'number'
              ? cause.code
              : null

          if (code === 1) {
            await userLocationApi.captureLoginLocation({
              role,
              consented: false,
              capture_status: 'DECLINED',
            })
          } else {
            await userLocationApi.captureLoginLocation({
              role,
              consented: current.consented,
              capture_status: current.consented ? 'UNAVAILABLE' : 'DECLINED',
            })
          }
          if (active) completedForRoleRef.current = role
          return
        }

        if (!active) return
        hadConsentedRef.current = true
        broadcastTabEvent({
          type: 'location.permission_synced',
          role,
          consented: true,
          captureStatus: 'CAPTURED',
        })
        await userLocationApi.captureLoginLocation({
          role,
          consented: true,
          capture_status: 'CAPTURED',
          latitude: Number(position.latitude.toFixed(7)),
          longitude: Number(position.longitude.toFixed(7)),
          accuracy_meters: Number.isFinite(position.accuracy)
            ? Number(position.accuracy.toFixed(2))
            : null,
        })
        if (active) completedForRoleRef.current = role
      } catch {
        // Login stays functional even if location capture cannot be saved.
      }
    }

    void syncBrowserLocation()

    return () => {
      active = false
      if (permStatusRef) permStatusRef.onchange = null
    }
  }, [role])

  return null
}
