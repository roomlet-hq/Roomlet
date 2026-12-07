import { getSupabaseClient } from '@/shared/lib/supabase'
import { NextResponse } from 'next/server'
import { extractThumbnail, inferMimeType, escapeXml, generateSectionUrl } from '@/shared/lib/feed'
import { SITE_URL } from '@/shared/lib/site-url'

// Force dynamic rendering (API route with query params)
export const dynamic = 'force-dynamic'
export const runtime = 'nodejs'
export const revalidate = 0 // Disable ISR caching
export const fetchCache = 'force-no-store'

/**
 * A new section is announced only after this delay. RSS is pulled by readers, so
 * the delay is just a filter on created_at; no scheduled job is needed. It gives
 * creators time to finish uploading and avoids announcing a section they hide
 * again right away.
 */
const ANNOUNCE_DELAY_MS = 60 * 60 * 1000

/**
 * GET /api/feed/rss
 *
 * RSS 2.0 feed announcing new public sections (sections.visible = true) that are
 * at least an hour old. ALWAYS SFW-only for public RSS consumption: adult
 * sections and adult profiles never appear, and neither do admin-unlisted profiles.
 * No view counts, categories or tags (those are retired).
 *
 * Query Parameters:
 * - username: Only that creator's sections (a per-profile feed)
 * - limit: Number of items to return (default: 20, max: 50)
 */
export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url)
    const username = searchParams.get('username')?.toLowerCase().replace(/^@/, '') || undefined
    const parsedLimit = parseInt(searchParams.get('limit') || '20', 10)
    const limit = Math.min(Math.max(Number.isNaN(parsedLimit) ? 20 : parsedLimit, 1), 50)

    const supabase = getSupabaseClient()
    const cutoff = new Date(Date.now() - ANNOUNCE_DELAY_MS).toISOString()

    const select = (withListing: boolean) => `
        id,
        title,
        blocks,
        created_at,
        is_nsfw,
        profiles!inner(username, display_name, avatar_url, is_nsfw${withListing ? ', listing_status' : ''})
      `

    const run = (withListing: boolean) => {
      let query = supabase
        .from('sections')
        .select(select(withListing))
        .eq('visible', true)
        .eq('is_nsfw', false) // SECURITY: RSS feed is always SFW-only
        .eq('profiles.is_nsfw', false)
        .lte('created_at', cutoff)
      if (username) query = query.eq('profiles.username', username)
      return query
        .order('created_at', { ascending: false })
        .order('id', { ascending: false }) // Stable sort
        .limit(limit)
    }

    let { data, error } = await run(true)
    // Until migration 053 is applied there is no listing_status column.
    if (error && /listing_status/i.test(error.message || '')) {
      ;({ data, error } = await run(false))
    }

    if (error) {
      console.error('[feed/rss] Database error:', error)
      return new NextResponse('Internal server error', { status: 500 })
    }

    const baseUrl = SITE_URL

    const sections = ((data || []) as any[]).filter(
      (section) => section.profiles?.listing_status !== 'unlisted'
    )

    const feedOwner = username
      ? sections[0]?.profiles?.display_name || sections[0]?.profiles?.username || username
      : null
    const feedTitle = feedOwner ? `${feedOwner} on Roomlet` : 'Roomlet - New sections'
    const feedDescription = feedOwner
      ? `New sections from ${feedOwner} on Roomlet`
      : 'New sections from creators on Roomlet'

    const rssItems = sections
      .map((section: any) => {
        const thumbnailUrl = extractThumbnail(section.blocks, section.id)
        const sectionPath = generateSectionUrl(section.profiles.username, section.title)
        const sectionUrl = `${baseUrl}${sectionPath}`
        const creator = section.profiles.display_name || section.profiles.username
        const mimeType = inferMimeType(thumbnailUrl)

        const description = `
        <![CDATA[
          <p><img src="${escapeXml(thumbnailUrl)}" alt="${escapeXml(section.title)}" style="max-width: 100%; height: auto;" /></p>
          <p>By ${escapeXml(creator)}</p>
        ]]>
      `.trim()

        // RSS 2.0 wants a length, but file size is not known without fetching; 0 is accepted.
        const enclosureTag = mimeType
          ? `<enclosure url="${escapeXml(thumbnailUrl)}" type="${mimeType}" length="0" />`
          : ''

        return `
    <item>
      <title>${escapeXml(section.title)}</title>
      <link>${escapeXml(sectionUrl)}</link>
      <guid isPermaLink="true">${escapeXml(sectionUrl)}</guid>
      <pubDate>${new Date(section.created_at).toUTCString()}</pubDate>
      <description>${description}</description>
      ${enclosureTag}
    </item>`
      })
      .join('\n')

    const selfUrl = `${baseUrl}/api/feed/rss${username ? `?username=${encodeURIComponent(username)}` : ''}`

    const rss = `<?xml version="1.0" encoding="UTF-8" ?>
<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom">
  <channel>
    <title>${escapeXml(feedTitle)}</title>
    <link>${baseUrl}</link>
    <description>${escapeXml(feedDescription)}</description>
    <language>en</language>
    <lastBuildDate>${new Date().toUTCString()}</lastBuildDate>
    <atom:link href="${escapeXml(selfUrl)}" rel="self" type="application/rss+xml" />
    <image>
      <url>${baseUrl}/app-icon.png</url>
      <title>${escapeXml(feedTitle)}</title>
      <link>${baseUrl}</link>
      <width>144</width>
      <height>144</height>
    </image>
    ${rssItems}
  </channel>
</rss>`

    return new NextResponse(rss, {
      headers: {
        'Content-Type': 'application/rss+xml; charset=utf-8',
        'Cache-Control': 'public, s-maxage=30, stale-while-revalidate=60, must-revalidate',
        'CDN-Cache-Control': 'public, s-maxage=30',
        'Vercel-CDN-Cache-Control': 'public, s-maxage=30',
      },
    })
  } catch (error) {
    console.error('[feed/rss] Unexpected error:', error)
    return new NextResponse('Internal server error', { status: 500 })
  }
}
