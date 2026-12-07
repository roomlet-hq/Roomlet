/**
 * Canonical site URL used for metadata, canonical links, Open Graph images,
 * structured data, the sitemap and robots.txt.
 *
 * Order:
 * 1. NEXT_PUBLIC_SITE_URL, when set (set it in production once the domain is final).
 * 2. The Vercel production domain. Vercel sets this to the custom domain when one
 *    is assigned to the project, otherwise to <project>.vercel.app. This stops
 *    previews and the sitemap from pointing at a domain that does not serve the site.
 * 3. https://roomlet.app as a last resort (local development without env vars).
 */
function resolveSiteUrl(): string {
  const explicit = process.env.NEXT_PUBLIC_SITE_URL
  const vercelProduction =
    process.env.NEXT_PUBLIC_VERCEL_PROJECT_PRODUCTION_URL || process.env.VERCEL_PROJECT_PRODUCTION_URL

  const raw = explicit || (vercelProduction ? `https://${vercelProduction}` : 'https://roomlet.app')
  return raw.replace(/\/+$/, '')
}

export const SITE_URL = resolveSiteUrl()

/** Host without protocol, e.g. "roomlet.app", for display in copy. */
export const SITE_HOST = SITE_URL.replace(/^https?:\/\//, '')
