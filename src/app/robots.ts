import { MetadataRoute } from 'next'
import { getSupabaseClient } from '@/shared/lib/supabase'
import { slugify } from '@/shared/lib/slug'
import { SITE_URL } from '@/shared/lib/site-url'


export default async function robots(): Promise<MetadataRoute.Robots> {
  const supabase = getSupabaseClient()

  // Fetch all NSFW section URLs to explicitly disallow them from indexing
  const { data: nsfwSections } = await supabase
    .from('sections')
    .select('id, title, profiles!inner(username)')
    .eq('is_nsfw', true)
    .eq('visible', true)

  const nsfwDisallowPatterns: string[] = []
  
  if (nsfwSections && nsfwSections.length > 0) {
    for (const section of nsfwSections) {
      // Disallow UUID-based URLs: /s/[uuid]
      nsfwDisallowPatterns.push(`/s/${section.id}`)
      
      // Disallow pretty URLs: /[username]/[slug]
      if (section.profiles && 'username' in section.profiles) {
        const username = (section.profiles as any).username
        const slug = slugify(section.title)
        nsfwDisallowPatterns.push(`/${username}/${slug}`)
      }
    }
  }

  return {
    rules: [
      {
        userAgent: '*',
        allow: [
          '/',           // Homepage
          '/creators',
          '/creators/*', // Label pages
        ],
        disallow: [
          '/api/',
          '/dashboard',
          '/dashboard/*',
          '/admin/',
          '/admin/*',
          '/auth/',
          '/_next/',     // Next.js internals
          ...nsfwDisallowPatterns,
        ],
      },
      // Special rule for image crawlers - also block NSFW
      {
        userAgent: ['Googlebot-Image', 'Bingbot-Image'],
        disallow: nsfwDisallowPatterns.length > 0 ? nsfwDisallowPatterns : ['/nsfw-placeholder'],
      },
    ],
    sitemap: `${SITE_URL}/sitemap.xml`,
  }
}
