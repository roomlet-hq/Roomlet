'use client'

import { useState, useEffect, useMemo } from 'react'
import { Users, Search, Shuffle } from 'lucide-react'
import CreatorCard from '@/features/profile/components/CreatorCard'
import { useNSFWPreferences } from '@/shared/lib/nsfw-preferences'
import { labelsAboveThreshold } from '@/shared/lib/profile-labels'
import { ListedProfile, meetsListingRule, visibleRooms } from '@/shared/lib/profile-listing'

interface Props {
  creators: ListedProfile[]
}

type Order = 'newest' | 'active' | 'shuffle'

const ORDER_OPTIONS: Array<{ id: Order; label: string }> = [
  { id: 'newest', label: 'Newest' },
  { id: 'active', label: 'Recently active' },
  { id: 'shuffle', label: 'Shuffle' },
]

function shuffled<T>(items: T[]): T[] {
  const copy = [...items]
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1))
    ;[copy[i], copy[j]] = [copy[j], copy[i]]
  }
  return copy
}

export default function CreatorsPageClient({ creators }: Props) {
  const { isEnabled: nsfwEnabled } = useNSFWPreferences()
  const [mounted, setMounted] = useState(false)
  const [query, setQuery] = useState('')
  const [order, setOrder] = useState<Order>('newest')
  const [shuffleSeed, setShuffleSeed] = useState(0)
  const [activeLabel, setActiveLabel] = useState<string | null>(null)

  // Prevent hydration mismatch
  useEffect(() => {
    setMounted(true)
  }, [])

  const showNsfw = mounted && nsfwEnabled

  // Apply the visitor's NSFW preference, then re-check the listing rule so a
  // profile whose only 3+ item room is NSFW does not show up for SFW visitors.
  const eligible = useMemo(() => {
    return creators
      .filter((creator) => showNsfw || !creator.is_nsfw)
      .filter((creator) => meetsListingRule(visibleRooms(creator, showNsfw)))
  }, [creators, showNsfw])

  // Labels become filter chips only once several listed profiles use them.
  const filterLabels = useMemo(
    () => labelsAboveThreshold(eligible.map((creator) => creator.labels)),
    [eligible]
  )

  const results = useMemo(() => {
    const needle = query.trim().replace(/^@/, '').toLowerCase()

    let list = eligible.filter((creator) => {
      if (activeLabel && !creator.labels.includes(activeLabel)) return false
      if (!needle) return true
      return (
        creator.username.toLowerCase().includes(needle) ||
        (creator.display_name || '').toLowerCase().includes(needle)
      )
    })

    if (order === 'newest') {
      list = [...list].sort((a, b) => (b.createdAt || '').localeCompare(a.createdAt || ''))
    } else if (order === 'active') {
      list = [...list].sort((a, b) => (b.lastActiveAt || '').localeCompare(a.lastActiveAt || ''))
    } else {
      // shuffleSeed only exists to re-run the shuffle when the button is pressed
      list = shuffleSeed >= 0 ? shuffled(list) : list
    }

    // Visitors who turned NSFW on see adult profiles first. This is a stable split,
    // so the chosen order (newest, recently active or shuffle) holds inside each group.
    if (showNsfw) {
      list = [...list.filter((creator) => creator.is_nsfw), ...list.filter((creator) => !creator.is_nsfw)]
    }
    return list
  }, [eligible, query, activeLabel, order, shuffleSeed, showNsfw])

  const handleOrder = (next: Order) => {
    setOrder(next)
    if (next === 'shuffle') setShuffleSeed((seed) => seed + 1)
  }

  return (
    <div className="min-h-screen bg-black">
      <div className="max-w-7xl mx-auto px-4 py-12">
        <div className="text-center mb-10">
          <h1 className="text-4xl font-serif font-semibold text-white mb-3">Profiles</h1>
          <p className="text-gray-400 text-lg">Discover people and everything they choose to share</p>
        </div>

        <div className="max-w-2xl mx-auto mb-6">
          <div className="relative">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-500" />
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search by name or @handle"
              aria-label="Search profiles by name or handle"
              className="ui-field pl-10 w-full"
            />
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-center gap-2 mb-6">
          {ORDER_OPTIONS.map((option) => (
            <button
              key={option.id}
              type="button"
              onClick={() => handleOrder(option.id)}
              className={`px-3 py-1.5 rounded-full text-sm border transition ${
                order === option.id
                  ? 'bg-white text-black border-white'
                  : 'text-gray-400 border-gray-800 hover:text-white hover:border-gray-600'
              }`}
            >
              {option.id === 'shuffle' && <Shuffle className="inline w-3.5 h-3.5 mr-1.5 -mt-0.5" />}
              {option.label}
            </button>
          ))}
        </div>

        {filterLabels.length > 0 && (
          <div className="flex flex-wrap items-center justify-center gap-2 mb-10">
            {filterLabels.map(({ label }) => (
              <button
                key={label}
                type="button"
                onClick={() => setActiveLabel(activeLabel === label ? null : label)}
                className={`px-3 py-1 rounded-full text-xs border transition ${
                  activeLabel === label
                    ? 'bg-gray-200 text-black border-gray-200'
                    : 'text-gray-300 border-gray-800 hover:border-gray-600'
                }`}
              >
                {label}
              </button>
            ))}
          </div>
        )}

        {results.length > 0 ? (
          <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-6">
            {results.map((creator) => (
              <CreatorCard
                key={creator.username}
                creator={creator}
                rooms={visibleRooms(creator, showNsfw)}
              />
            ))}
          </div>
        ) : (
          <div className="text-center py-16">
            <Users className="w-16 h-16 mx-auto mb-4 text-gray-600" />
            <h3 className="text-2xl font-semibold text-gray-300 mb-2">
              {query || activeLabel ? 'No matching profiles' : 'No profiles yet'}
            </h3>
            <p className="text-gray-500">
              {query || activeLabel
                ? 'Try a different name, handle or label'
                : !nsfwEnabled
                  ? 'Enable NSFW content to see more profiles'
                  : 'Profiles appear here once they share a public room with at least 3 items'}
            </p>
          </div>
        )}
      </div>
    </div>
  )
}
