import { getSupabaseClient } from '@/shared/lib/supabase'
import { fetchListedProfiles } from '@/shared/lib/listed-profiles'
import type { Metadata } from 'next'
import CreatorsPageClient from './CreatorsPageClient'

export const revalidate = 60

export const metadata: Metadata = {
  title: 'Profiles - Discover people on Roomlet',
  description: 'Browse profiles on Roomlet. Everything a person wants to share, in one place you can easily navigate.',
}

export default async function CreatorsPage() {
  const supabase = getSupabaseClient()

  // A profile is listed when it has at least 1 public room with 3+ items.
  // Ordering and search happen in the client (newest, recently active, shuffle;
  // never by popularity).
  const creators = await fetchListedProfiles(supabase)

  return <CreatorsPageClient creators={creators} />
}
