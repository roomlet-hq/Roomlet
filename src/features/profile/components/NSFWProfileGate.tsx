'use client'

import { useCallback, useEffect, useState } from 'react'
import { EyeOff, User } from 'lucide-react'
import type { Profile, ProfileCategory, Section } from '@/shared/lib/types'
import { sanitizeUrl } from '@/shared/lib/sanitize'
import {
  enableNSFW,
  getNSFWPreferences,
  setAgeVerified,
} from '@/shared/lib/nsfw-preferences'
import AgeVerificationModal from '@/shared/components/AgeVerificationModal'
import ProfileCard from './ProfileCard'

/**
 * Identity-only data for an adult profile. This is all the server renders into
 * the page HTML: name, handle, avatar, labels and external links. No bio, no
 * sections, no banner, no bookmarks.
 */
export interface NSFWProfileIdentity {
  username: string
  display_name: string | null
  avatar_url: string | null
  labels: string[]
  links: string[]
}

interface LoadedContent {
  profile: Profile
  sections: Section[]
  categories?: ProfileCategory[]
  bookmarks: any[]
}

type Phase = 'checking' | 'gated' | 'loading' | 'ready' | 'error'

function hostLabel(url: string): string {
  try {
    return new URL(url).hostname.replace(/^www\./, '')
  } catch {
    return url
  }
}

export default function NSFWProfileGate({ identity }: { identity: NSFWProfileIdentity }) {
  const [phase, setPhase] = useState<Phase>('checking')
  const [content, setContent] = useState<LoadedContent | null>(null)
  const [showAgeGate, setShowAgeGate] = useState(false)

  const name = identity.display_name || identity.username

  const loadContent = useCallback(async () => {
    setPhase('loading')
    try {
      const response = await fetch(`/api/profiles/${encodeURIComponent(identity.username)}/content`)
      if (!response.ok) throw new Error(`Failed with ${response.status}`)
      setContent((await response.json()) as LoadedContent)
      setPhase('ready')
    } catch (error) {
      console.error('Failed to load profile content:', error)
      setPhase('error')
    }
  }, [identity.username])

  // The preference lives in localStorage, so it can only be read after mount.
  useEffect(() => {
    const allowed = () => {
      const prefs = getNSFWPreferences()
      return prefs.enabled && prefs.ageVerified
    }
    if (allowed()) void loadContent()
    else setPhase('gated')

    const onChange = () => {
      if (allowed()) void loadContent()
      else {
        setContent(null)
        setPhase('gated')
      }
    }
    window.addEventListener('nsfw-preference-changed', onChange)
    return () => window.removeEventListener('nsfw-preference-changed', onChange)
  }, [loadContent])

  if (phase === 'ready' && content) {
    return (
      <ProfileCard
        profile={content.profile}
        sections={content.sections}
        categories={content.categories}
        bookmarks={content.bookmarks}
      />
    )
  }

  const handleConfirm = () => {
    setAgeVerified()
    enableNSFW() // fires nsfw-preference-changed, which loads the content
    setShowAgeGate(false)
  }

  const busy = phase === 'checking' || phase === 'loading'

  return (
    <div className="min-h-screen bg-black text-white">
      <div className="max-w-xl mx-auto px-6 py-20 text-center">
        <div className="w-28 h-28 rounded-full border border-gray-800 bg-gray-900 mx-auto mb-6 overflow-hidden flex items-center justify-center">
          {identity.avatar_url ? (
            <img
              src={sanitizeUrl(identity.avatar_url)}
              alt={name}
              className="w-full h-full object-cover"
            />
          ) : (
            <User className="w-12 h-12 text-gray-500" />
          )}
        </div>

        <h1 className="text-3xl font-serif font-semibold">{name}</h1>
        <p className="text-gray-400 mt-1">@{identity.username}</p>

        {identity.labels.length > 0 && (
          <div className="flex flex-wrap justify-center gap-2 mt-4">
            {identity.labels.map((label) => (
              <span
                key={label}
                className="px-3 py-1 rounded-full text-xs border border-gray-800 text-gray-300"
              >
                {label}
              </span>
            ))}
          </div>
        )}

        {identity.links.length > 0 && (
          <ul className="mt-6 space-y-1">
            {identity.links.map((url) => (
              <li key={url}>
                <a
                  href={sanitizeUrl(url)}
                  target="_blank"
                  rel="noopener noreferrer nofollow"
                  className="text-sm text-gray-400 hover:text-white underline-offset-4 hover:underline"
                >
                  {hostLabel(url)}
                </a>
              </li>
            ))}
          </ul>
        )}

        <div className="mt-10 rounded-2xl border border-red-500/20 bg-gray-900/60 p-6">
          <div className="inline-flex p-3 bg-red-500/10 rounded-full mb-3">
            <EyeOff className="w-6 h-6 text-red-400" />
          </div>
          <p className="text-gray-200 font-medium">This profile contains adult content.</p>
          <p className="text-sm text-gray-500 mt-1">You must be 18 or older to view it.</p>

          {phase === 'error' ? (
            <button
              onClick={() => void loadContent()}
              className="mt-5 px-6 py-3 bg-white text-black hover:bg-gray-200 rounded-lg font-medium transition-colors"
            >
              Try again
            </button>
          ) : (
            <button
              onClick={() => setShowAgeGate(true)}
              disabled={busy}
              className="mt-5 px-6 py-3 bg-white text-black hover:bg-gray-200 disabled:opacity-60 rounded-lg font-medium transition-colors"
            >
              {phase === 'loading' ? 'Loading…' : 'Show profile'}
            </button>
          )}
          <p className="text-xs text-gray-600 mt-3">
            This also turns on adult content across Roomlet on this device.
          </p>
        </div>
      </div>

      <AgeVerificationModal
        isOpen={showAgeGate}
        onConfirm={handleConfirm}
        onCancel={() => setShowAgeGate(false)}
      />
    </div>
  )
}
