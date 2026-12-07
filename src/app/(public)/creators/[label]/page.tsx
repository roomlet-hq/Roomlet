import Link from 'next/link'
import { notFound } from 'next/navigation'
import type { Metadata } from 'next'
import { getSupabaseClient } from '@/shared/lib/supabase'
import { fetchListedProfiles } from '@/shared/lib/listed-profiles'
import { LABEL_FILTER_THRESHOLD, normalizeLabel } from '@/shared/lib/profile-labels'
import { visibleRooms } from '@/shared/lib/profile-listing'
import CreatorCard from '@/features/profile/components/CreatorCard'

export const revalidate = 300

interface PageProps {
  params: Promise<{ label: string }> | { label: string }
}

async function getLabelProfiles(rawLabel: string) {
  let decoded = rawLabel
  try {
    decoded = decodeURIComponent(rawLabel)
  } catch {
    return null
  }
  const label = normalizeLabel(decoded)

  // Crawlable label pages exist only for labels above the threshold, and never
  // include NSFW profiles.
  const listed = (await fetchListedProfiles(getSupabaseClient())).filter(
    (profile) => !profile.is_nsfw
  )
  const matching = listed.filter((profile) => profile.labels.includes(label))
  if (matching.length < LABEL_FILTER_THRESHOLD) return null

  return { label, profiles: matching }
}

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const { label } = await params
  const data = await getLabelProfiles(label)
  if (!data) {
    return { title: 'Profiles - Roomlet', robots: { index: false, follow: false } }
  }
  return {
    title: `${data.label} profiles on Roomlet`,
    description: `People on Roomlet who describe themselves as ${data.label}, and everything they choose to share.`,
  }
}

export default async function LabelPage({ params }: PageProps) {
  const { label } = await params
  const data = await getLabelProfiles(label)
  if (!data) notFound()

  const profiles = [...data.profiles].sort((a, b) =>
    (b.createdAt || '').localeCompare(a.createdAt || '')
  )

  return (
    <div className="min-h-screen bg-black">
      <div className="max-w-7xl mx-auto px-4 py-12">
        <div className="text-center mb-10">
          <Link href="/creators" className="text-sm text-gray-500 hover:text-white transition">
            ← All profiles
          </Link>
          <h1 className="text-4xl font-serif font-semibold text-white mt-4 mb-3 capitalize">
            {data.label}
          </h1>
          <p className="text-gray-400 text-lg">Profiles that share this label</p>
        </div>

        <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-6">
          {profiles.map((profile) => (
            <CreatorCard
              key={profile.username}
              creator={profile}
              rooms={visibleRooms(profile, false)}
            />
          ))}
        </div>
      </div>
    </div>
  )
}
