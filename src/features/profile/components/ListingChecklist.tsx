'use client'

import Link from 'next/link'
import type { Profile } from '@/shared/lib/types'
import {
  getListingExtrasStart,
  listingExtrasEnforced,
  missingListingExtras,
} from '@/shared/lib/profile-listing'

const COPY = {
  avatar: 'Add an avatar',
  label: 'Add at least one label (for example Artist or Builder)',
  email: 'Confirm your email address',
} as const

/**
 * Prompts owners to complete the listing extras (avatar, label, confirmed email)
 * before they become required. Shows nothing when the profile is complete.
 */
export default function ListingChecklist({ profile }: { profile: Profile }) {
  const missing = missingListingExtras({
    avatar_url: profile.avatar_url,
    labels: profile.labels,
    // Unknown until migration 053 is applied: do not nag about it.
    email_confirmed: profile.email_confirmed ?? true,
  })
  if (missing.length === 0) return null

  const start = getListingExtrasStart()
  const enforced = listingExtrasEnforced()

  return (
    <div className="ui-card p-5 mb-6 border-yellow-900/50">
      <h2 className="text-base font-medium text-white">
        {enforced
          ? 'Your profile is not listed on the Profiles page yet'
          : 'Get ready to be listed on the Profiles page'}
      </h2>
      <p className="text-sm text-gray-400 mt-1">
        {enforced
          ? 'Listing needs an avatar, a label and a confirmed email.'
          : start
            ? `From ${start.toLocaleDateString()}, listing needs an avatar, a label and a confirmed email.`
            : 'Soon, listing will need an avatar, a label and a confirmed email.'}
      </p>
      <ul className="text-sm text-gray-300 mt-3 list-disc pl-5 space-y-1">
        {missing.map((item) => (
          <li key={item}>
            {COPY[item]}
            {item === 'email' && (
              <>
                {' '}
                (<Link href="/dashboard/settings" className="underline">account settings</Link>)
              </>
            )}
          </li>
        ))}
      </ul>
    </div>
  )
}
