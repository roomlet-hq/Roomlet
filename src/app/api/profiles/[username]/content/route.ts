import { NextResponse } from 'next/server'
import { getPublicProfile } from '@/shared/lib/public-profile'

export const dynamic = 'force-dynamic'

/**
 * GET /api/profiles/:username/content
 *
 * Adult (NSFW) profiles are served as an identity-only page, so their sections
 * are not in the page HTML that search engines and link previews read. After the
 * visitor passes the 18+ gate, the browser loads the profile content from here.
 *
 * This keeps content out of the indexed HTML. It is not access control: the data
 * is public and anyone can call this endpoint directly (see the plan's known limit).
 */
export async function GET(
  _request: Request,
  { params }: { params: { username: string } }
) {
  const data = await getPublicProfile(params.username)

  // Only adult profiles use this endpoint; everything else is in the page HTML.
  if (!data || !data.profile.is_nsfw) {
    return NextResponse.json({ error: 'Not found' }, { status: 404 })
  }

  return NextResponse.json(
    { profile: data.profile, sections: data.sections, categories: data.categories, bookmarks: data.bookmarks },
    { headers: { 'Cache-Control': 'public, s-maxage=60, stale-while-revalidate=120' } }
  )
}
