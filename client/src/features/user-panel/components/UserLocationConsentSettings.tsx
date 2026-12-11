'use client'

import { useCallback, useEffect, useState } from 'react'
import { userLocationApi } from '../services/user-location-api'
import type { LocationConsent } from '@/shared/types/location.types'
import { UserPrimaryButton } from './UserPrimaryButton'

export function UserLocationConsentSettings() {
  const [consent, setConsent] = useState<LocationConsent | null>(null)
  const [isLoading, setIsLoading] = useState(true)
  const [isSaving, setIsSaving] = useState(false)
  const [error, setError] = useState('')

  const loadConsent = useCallback(async () => {
    setIsLoading(true)
    setError('')
    try {
      setConsent(await userLocationApi.getConsent())
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Unable to load location settings.')
    } finally {
      setIsLoading(false)
    }
  }, [])

  useEffect(() => {
    void loadConsent()
  }, [loadConsent])

  const saveConsent = async (consented: boolean) => {
    setIsSaving(true)
    setError('')
    try {
      setConsent(await userLocationApi.updateConsent(consented))
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Unable to update location consent.')
    } finally {
      setIsSaving(false)
    }
  }

  return (
    <section className="rounded-xl border border-gray-200 bg-white p-6">
      <h2 className="text-lg font-semibold text-gray-900">Location sharing</h2>
      <p className="mt-2 text-sm text-gray-600">
        Your consent is required before a location update can be saved. Turning consent off permanently clears saved coordinates while retaining login timestamps.
      </p>
      {isLoading ? (
        <p className="mt-4 text-sm text-gray-500" role="status">Loading location settings…</p>
      ) : consent ? (
        <div className="mt-4 flex flex-wrap items-center gap-3">
          <span className="text-sm text-gray-700">
            {consent?.consented ? 'Consent is on' : 'Consent is off'}
            {consent?.admin_disabled ? ' · sharing is restricted by account policy' : ''}
          </span>
          <UserPrimaryButton
            disabled={isSaving}
            isLoading={isSaving}
            onClick={() => void saveConsent(!consent?.consented)}
            type="button"
            variant="outline"
          >
            Turn consent {consent?.consented ? 'off' : 'on'}
          </UserPrimaryButton>
        </div>
      ) : (
        <button className="mt-4 underline" onClick={() => void loadConsent()} type="button">
          Retry loading settings
        </button>
      )}
      {error && <p className="mt-3 text-sm text-red-700" role="alert">{error}</p>}
    </section>
  )
}
