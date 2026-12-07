'use client'

import { useEffect, useState } from 'react'
import { Eye, Bookmark } from 'lucide-react'
import type { Profile, Section } from '@/shared/lib/types'

interface OwnerCounts {
  views: number
  bookmarks?: number
}

interface Props {
  section: Section
  profile: Profile
  isOwner: boolean
}

/**
 * Counts for one section.
 *
 * - Owner: always sees the view count, and the bookmark count unless they
 *   switched it off in account settings. Loaded from /api/sections/counts.
 * - Visitors: see the view count only when the owner turned on
 *   show_view_count_public. Visitors never see bookmark counts.
 */
export default function SectionCounts({ section, profile, isOwner }: Props) {
  const [ownerCounts, setOwnerCounts] = useState<Record<string, OwnerCounts> | null>(null)

  useEffect(() => {
    if (!isOwner) return
    let cancelled = false
    fetch('/api/sections/counts', { credentials: 'include' })
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (!cancelled && data?.counts) setOwnerCounts(data.counts)
      })
      .catch(() => {})
    return () => {
      cancelled = true
    }
  }, [isOwner, profile.show_bookmark_count_owner])

  let views: number | null = null
  let bookmarks: number | null = null

  if (isOwner) {
    const mine = ownerCounts?.[section.id]
    views = mine?.views ?? section.view_count ?? 0
    bookmarks = mine?.bookmarks ?? null
  } else if (profile.show_view_count_public) {
    views = section.view_count ?? 0
  }

  if (views === null && bookmarks === null) return null

  return (
    <div className="flex items-center gap-4 text-xs text-gray-500">
      {views !== null && (
        <span className="inline-flex items-center gap-1.5">
          <Eye size={14} />
          {views.toLocaleString()} {views === 1 ? 'view' : 'views'}
        </span>
      )}
      {bookmarks !== null && (
        <span className="inline-flex items-center gap-1.5">
          <Bookmark size={14} />
          {bookmarks.toLocaleString()} {bookmarks === 1 ? 'bookmark' : 'bookmarks'}
        </span>
      )}
    </div>
  )
}
