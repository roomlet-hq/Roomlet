import { MetadataRoute } from 'next'
import { getSupabaseClient } from '@/shared/lib/supabase'
import { slugify } from '@/shared/lib/slug'
import { labelsAboveThreshold } from '@/shared/lib/profile-labels'
import { SITE_URL } from '@/shared/lib/site-url'


export const revalidate = 3600 // regenerate at most hourly instead of querying on every crawl

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const supabase = getSupabaseClient()

  // Profiles: only those with at least one public section (the same idea as the
  // listing rule) that an admin has not unlisted. Adult profiles are included
  // because they are served as an identity-only page (see NSFWProfileGate).
  const profileSelect = (withListing: boolean) =>
    `username, updated_at, is_nsfw, labels${withListing ? ', listing_status' : ''}, sections!inner(id)`

  let { data: profileRows, error: profileError } = await supabase
    .from('profiles')
    .select(profileSelect(true))
    .eq('sections.visible', true)
    .order('updated_at', { ascending: false })
    .limit(5000)

  // Until migration 053 is applied there is no listing_status column.
  if (profileError && /listing_status/i.test(profileError.message || '')) {
    ;({ data: profileRows, error: profileError } = await supabase
      .from('profiles')
      .select(profileSelect(false))
      .eq('sections.visible', true)
      .order('updated_at', { ascending: false })
      .limit(5000))
  }

  const profiles = ((profileRows || []) as any[]).filter(
    (profile) => profile.listing_status !== 'unlisted'
  )

  const userProfiles = profiles.map((profile) => ({
    url: `${SITE_URL}/${profile.username}`,
    lastModified: profile.updated_at ? new Date(profile.updated_at) : new Date(),
    changeFrequency: 'daily' as const,
    priority: 0.8,
  }))

  // Public sections (visible = true) of SFW, listed profiles. The old `published`
  // flag only fed the retired gallery, so it no longer decides indexing.
  const sectionSelect = (withListing: boolean) =>
    `id, title, updated_at, is_nsfw, profiles!inner(username, is_nsfw${withListing ? ', listing_status' : ''})`

  let { data: sectionRows, error: sectionError } = await supabase
    .from('sections')
    .select(sectionSelect(true))
    .eq('visible', true)
    .eq('is_nsfw', false) // Only include SFW content in sitemap
    .order('updated_at', { ascending: false })
    .limit(5000)

  if (sectionError && /listing_status/i.test(sectionError.message || '')) {
    ;({ data: sectionRows, error: sectionError } = await supabase
      .from('sections')
      .select(sectionSelect(false))
      .eq('visible', true)
      .eq('is_nsfw', false)
      .order('updated_at', { ascending: false })
      .limit(5000))
  }

  const sectionPages = ((sectionRows || []) as any[])
    .filter((section) => {
      const owner = section.profiles as any
      return owner?.username && !owner.is_nsfw && owner.listing_status !== 'unlisted'
    })
    .map((section) => {
      const username = (section.profiles as any).username
      const slug = slugify(section.title)

      return {
        url: `${SITE_URL}/${username}/${slug}`,
        lastModified: section.updated_at ? new Date(section.updated_at) : new Date(),
        changeFrequency: 'weekly' as const,
        priority: 0.7,
      }
    })

  // Crawlable label pages (/creators/artist) only for labels used by several
  // listed profiles. Adult profiles never count toward label pages.
  const labelPages = labelsAboveThreshold(
    profiles
      .filter((profile) => !profile.is_nsfw)
      .map((profile: any) => (Array.isArray(profile.labels) ? profile.labels : []))
  ).map(({ label }) => ({
    url: `${SITE_URL}/creators/${encodeURIComponent(label)}`,
    lastModified: new Date(),
    changeFrequency: 'daily' as const,
    priority: 0.6,
  }))

  return [
    // Core pages
    {
      url: SITE_URL,
      lastModified: new Date(),
      changeFrequency: 'daily',
      priority: 1.0,
    },
    {
      url: `${SITE_URL}/creators`,
      lastModified: new Date(),
      changeFrequency: 'daily',
      priority: 0.9,
    },
    // Auth pages (low priority)
    {
      url: `${SITE_URL}/login`,
      lastModified: new Date(),
      changeFrequency: 'monthly',
      priority: 0.3,
    },
    {
      url: `${SITE_URL}/signup`,
      lastModified: new Date(),
      changeFrequency: 'monthly',
      priority: 0.3,
    },
    // Dynamic content (profiles and sections)
    ...labelPages,
    ...userProfiles,
    ...sectionPages,
  ]
}
