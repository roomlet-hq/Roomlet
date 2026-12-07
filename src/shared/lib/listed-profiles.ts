import type { SupabaseClient } from '@supabase/supabase-js'
import {
  ListedProfile,
  meetsListingExtras,
  meetsListingRule,
  toListedRoom,
} from './profile-listing'

/**
 * Loads every profile that meets the listing rule (at least 1 public room with
 * 3+ items), is not unlisted by an admin, and (once enforcement starts) has an
 * avatar, a label and a confirmed email. Public room = sections.visible = true.
 * Only lean room summaries are returned (no block JSON), so the page payload
 * stays small.
 *
 * NSFW profiles and NSFW rooms are still returned; the client hides them unless
 * the visitor has opted in.
 */
export async function fetchListedProfiles(
  supabase: SupabaseClient<any, any, any>
): Promise<ListedProfile[]> {
  // Newer columns come from migrations 052 (labels) and 053 (listing_status,
  // email_confirmed). Until they are applied, fall back to the older shape so the
  // Profiles page never goes empty because of a missing migration.
  const columns = (withLabels: boolean, withListing: boolean) => `
      username,
      display_name,
      avatar_url,
      bio,
      is_premium,
      is_nsfw,
      ${withLabels ? 'labels,' : ''}
      ${withListing ? 'listing_status, email_confirmed,' : ''}
      created_at,
      sections!inner(
        id,
        title,
        blocks,
        is_nsfw,
        updated_at,
        visible
      )
    `

  const attempts: Array<[boolean, boolean]> = [
    [true, true],
    [true, false],
    [false, false],
  ]

  let data: any[] | null = null
  for (const [withLabels, withListing] of attempts) {
    const result = await supabase
      .from('profiles')
      .select(columns(withLabels, withListing))
      .eq('sections.visible', true)
    if (!result.error) {
      data = result.data as any[]
      break
    }
    const message = result.error.message || ''
    if (!/labels|listing_status|email_confirmed/i.test(message)) {
      console.error('[listed-profiles] query failed:', message)
      data = []
      break
    }
  }

  const listed: ListedProfile[] = []

  for (const profile of (data || []) as any[]) {
    // Admin-unlisted profiles stay reachable by link but are not listed.
    if (profile.listing_status === 'unlisted') continue

    // Avatar, label and confirmed email. Not enforced until the rollout date;
    // profiles without email_confirmed data (migration 053 missing) are not blocked.
    if (
      !meetsListingExtras({
        avatar_url: profile.avatar_url,
        labels: profile.labels,
        email_confirmed: 'email_confirmed' in profile ? profile.email_confirmed : true,
      })
    ) {
      continue
    }

    const rooms = (profile.sections || [])
      .map(toListedRoom)
      .sort((a: any, b: any) => (b.updatedAt || '').localeCompare(a.updatedAt || ''))

    if (!meetsListingRule(rooms)) continue

    listed.push({
      username: profile.username,
      display_name: profile.display_name ?? null,
      avatar_url: profile.avatar_url ?? null,
      bio: profile.bio ?? null,
      is_premium: !!profile.is_premium,
      is_nsfw: !!profile.is_nsfw,
      labels: Array.isArray(profile.labels) ? profile.labels : [],
      createdAt: profile.created_at ?? null,
      lastActiveAt: rooms[0]?.updatedAt ?? null,
      rooms,
    })
  }

  return listed
}
