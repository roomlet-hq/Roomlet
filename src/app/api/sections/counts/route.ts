import { NextResponse } from 'next/server'
import { getSupabaseServerClient } from '@/shared/lib/supabase-server'
import { getBookmarkCounts } from '@/shared/lib/bookmark-counts'

export const dynamic = 'force-dynamic'

/**
 * GET /api/sections/counts
 *
 * The signed-in owner's own view and bookmark counts, keyed by section id.
 * Bookmark counts are left out when the owner switched them off. Visitors never
 * get anything from here; they only see view counts the owner chose to show.
 */
export async function GET() {
  const supabase = await getSupabaseServerClient()

  const {
    data: { user },
  } = await supabase.auth.getUser()
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

  const { data: profile } = await supabase
    .from('profiles')
    .select('id, show_bookmark_count_owner')
    .eq('user_id', user.id)
    .single()
  if (!profile) return NextResponse.json({ error: 'Profile not found' }, { status: 404 })

  const { data: sections, error } = await supabase
    .from('sections')
    .select('id, view_count')
    .eq('profile_id', profile.id)

  if (error) {
    console.error('Failed to load section counts:', error)
    return NextResponse.json({ error: 'Failed to load counts' }, { status: 500 })
  }

  const ids = (sections || []).map((section: any) => section.id as string)
  const wantsBookmarks = (profile as any).show_bookmark_count_owner !== false
  const bookmarkCounts = wantsBookmarks ? await getBookmarkCounts(supabase, ids) : null

  const counts: Record<string, { views: number; bookmarks?: number }> = {}
  for (const section of (sections || []) as any[]) {
    counts[section.id] = {
      views: section.view_count || 0,
      ...(bookmarkCounts ? { bookmarks: bookmarkCounts.get(section.id) || 0 } : {}),
    }
  }

  return NextResponse.json({ counts })
}
