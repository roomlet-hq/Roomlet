import { Profile, Section } from '@/shared/lib/types'
import ProfileCard from '@/features/profile/components/ProfileCard'
import NSFWProfileGate from '@/features/profile/components/NSFWProfileGate'
import { notFound, permanentRedirect } from 'next/navigation'
import { getPublicProfile as getProfile } from '@/shared/lib/public-profile'
import { resolveRenamedUsername } from '@/shared/lib/username-redirect'
import type { Metadata } from 'next'
import { getSupabaseServerClient } from '@/shared/lib/supabase-server'
import { SITE_URL } from '@/shared/lib/site-url'

// ISR: revalidate every 30 seconds. On-demand revalidation is triggered
// when sections are published/unpublished/deleted.
export const revalidate = 60


interface PageProps {
  // In Next.js 15, params is a Promise — must be awaited.
  params: Promise<{ username: string }>
}

/** Pull every external link a user has put on their profile (for sameAs / identity linking). */
function collectLinks(sections: Section[], sfwOnly = false): string[] {
  const urls = sections
    .filter((s) => !sfwOnly || !s.is_nsfw)
    .flatMap((s) => s.blocks || [])
    .filter((b: any) => b.type === 'links' && b.content?.links)
    .flatMap((b: any) => b.content.links.map((l: any) => l?.url))
    .filter((u: unknown): u is string => typeof u === 'string' && /^https?:\/\//i.test(u))
  return Array.from(new Set(urls)).slice(0, 15)
}

/** Build a description that says what the profile is about, even when the bio is empty. */
function buildDescription(name: string, username: string, bio: string | null | undefined, sections: Section[]) {
  const topics = sections.map((s) => s.title).filter(Boolean).slice(0, 4)
  const base = bio?.trim() || `${name} (@${username}) on Roomlet.`
  const suffix = topics.length ? ` Sections: ${topics.join(', ')}.` : ''
  return `${base}${suffix}`.slice(0, 300)
}

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const { username } = await params
  const data = await getProfile(username)

  if (!data) {
    return {
      title: 'Profile Not Found',
      description: 'This profile does not exist.',
      robots: { index: false, follow: false },
    }
  }

  const { profile, sections } = data
  const name = profile.display_name || profile.username
  const isAdult = !!profile.is_nsfw
  const labelText = (profile.labels || []).join(', ')
  // Adult profiles are indexable as an identity page only: name, handle and labels.
  // No bio and no section titles, because those can describe adult content.
  const description = isAdult
    ? `${name} (@${profile.username}) on Roomlet.${labelText ? ` ${labelText}.` : ''}`.slice(0, 300)
    : buildDescription(name, profile.username, profile.bio, sections)
  const profileUrl = `${SITE_URL}/${profile.username}`
  const ogImage = `${SITE_URL}/${profile.username}/opengraph-image`

  // Title always carries BOTH display name and @username, so searches for either match.
  const title = profile.display_name && profile.display_name !== profile.username
    ? `${name} (@${profile.username})`
    : `@${profile.username}`

  const keywords = Array.from(new Set([
    name,
    profile.username,
    `${profile.username} Roomlet`,
    `${name} profile`,
    ...(isAdult ? [] : sections.slice(0, 6).map((s) => s.title).filter(Boolean)),
  ]))

  // Index only profiles with at least one public section (the same idea as the
  // listing rule), and never admin-unlisted ones. Adult profiles are indexable
  // because the server only renders their identity (see NSFWProfileGate).
  const indexable = sections.length > 0 && profile.listing_status !== 'unlisted'

  return {
    title,
    description,
    keywords,
    authors: [{ name, url: profileUrl }],
    creator: name,
    publisher: 'Roomlet',
    robots: !indexable
      ? { index: false, follow: false }
      : isAdult
        // Indexable identity page, but keep its images out of image search and previews.
        ? { index: true, follow: true, noimageindex: true, googleBot: { index: true, follow: true, noimageindex: true, 'max-image-preview': 'none', 'max-snippet': 160 } }
        : { index: true, follow: true, googleBot: { index: true, follow: true, 'max-image-preview': 'large', 'max-snippet': -1 } },
    // Page-level adult label, so search engines classify these pages individually
    // instead of treating the whole site as adult (SafeSearch).
    ...(isAdult ? { other: { rating: 'adult' } } : {}),
    alternates: { canonical: profileUrl },
    openGraph: {
      title,
      description,
      url: profileUrl,
      siteName: 'Roomlet',
      locale: 'en_US',
      type: 'profile',
      images: [{ url: ogImage, width: 1200, height: 630, alt: `${name}'s profile on Roomlet`, type: 'image/png' }],
    },
    twitter: {
      card: 'summary_large_image',
      title,
      description,
      images: [ogImage],
    },
  }
}

export default async function PublicProfilePage({ params }: PageProps) {
  const { username } = await params
  const data = await getProfile(username)

  if (!data) {
    // A renamed profile's old URL keeps working: send visitors and crawlers to the new one.
    const renamedTo = await resolveRenamedUsername(username)
    if (renamedTo) permanentRedirect(`/${renamedTo}`)
    notFound()
  }

  const { profile, sections, categories, bookmarks } = data
  const name = profile.display_name || profile.username
  const profileUrl = `${SITE_URL}/${profile.username}`
  const isAdult = !!profile.is_nsfw
  const links = collectLinks(sections, isAdult)
  const { data: verifiedRows } = await ((await getSupabaseServerClient()) as any)
    .from('verified_links').select('url').eq('user_id', (profile as any).user_id)
  const verified: string[] = (verifiedRows || []).map((r: any) => r.url)
  const topics = isAdult ? [] : sections.map((s) => s.title).filter(Boolean).slice(0, 8)
  // Labels describe the person, so they lead; room titles fill the rest.

  // JSON-LD: Person + ProfilePage is what search engines and AI answer engines read
  // to connect a name / @handle to a real entity and its other accounts.
  const jsonLd = [
    {
      '@context': 'https://schema.org',
      '@type': 'ProfilePage',
      '@id': `${profileUrl}#profile`,
      url: profileUrl,
      name: `${name} (@${profile.username})`,
      dateModified: profile.updated_at || undefined,
      dateCreated: (profile as any).created_at || undefined,
      isPartOf: { '@type': 'WebSite', name: 'Roomlet', url: SITE_URL },
      mainEntity: {
        '@type': 'Person',
        '@id': `${profileUrl}#person`,
        name,
        alternateName: Array.from(new Set([profile.username, `@${profile.username}`])),
        identifier: profile.username,
        description: isAdult ? undefined : profile.bio || undefined,
        image: isAdult ? undefined : profile.avatar_url || undefined,
        url: profileUrl,
        knowsAbout: [...(profile.labels || []), ...topics].length ? [...(profile.labels || []), ...topics].slice(0, 12) : undefined,
        sameAs: verified.length ? verified : undefined,
        interactionStatistic: undefined,
      },
    },
    {
      '@context': 'https://schema.org',
      '@type': 'BreadcrumbList',
      itemListElement: [
        { '@type': 'ListItem', position: 1, name: 'Roomlet', item: SITE_URL },
        { '@type': 'ListItem', position: 2, name: 'Profiles', item: `${SITE_URL}/creators` },
        { '@type': 'ListItem', position: 3, name, item: profileUrl },
      ],
    },
  ]

  return (
    <>
      {verified.map((url) => <link key={url} rel="me" href={url} />)}
      <script
        type="application/ld+json"
        // Escape "<" so user-supplied text can never close the script tag.
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd).replace(/</g, '\\u003c') }}
      />
      {isAdult ? (
        // Identity only in the HTML; content loads after the 18+ gate.
        <NSFWProfileGate
          identity={{
            username: profile.username,
            display_name: profile.display_name ?? null,
            avatar_url: profile.avatar_url ?? null,
            labels: profile.labels || [],
            links,
          }}
        />
      ) : (
        <ProfileCard profile={profile} sections={sections} categories={categories} bookmarks={bookmarks} />
      )}
    </>
  )
}
