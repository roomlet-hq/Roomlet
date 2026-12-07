import { NextResponse } from 'next/server'
import { getSupabaseClient } from '@/shared/lib/supabase'

/**
 * GET /api/labels?q=art
 * Existing labels (most used first) matching the query, so people pick an
 * existing label instead of fragmenting ("artist", "artiste", "digital artist").
 * NSFW profiles are left out so their labels are not surfaced publicly.
 */
export const revalidate = 60

export async function GET(request: Request) {
  const q = (new URL(request.url).searchParams.get('q') || '').trim().toLowerCase()

  const supabase = getSupabaseClient()
  const { data, error } = await supabase
    .from('profiles')
    .select('labels')
    .eq('is_nsfw', false)
    .not('labels', 'eq', '{}')
    .limit(5000)

  if (error) {
    return NextResponse.json({ labels: [] })
  }

  const counts = new Map<string, number>()
  for (const row of (data || []) as Array<{ labels: string[] | null }>) {
    for (const label of new Set(row.labels || [])) {
      counts.set(label, (counts.get(label) || 0) + 1)
    }
  }

  const labels = Array.from(counts.entries())
    .filter(([label]) => !q || label.includes(q))
    .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
    .slice(0, 8)
    .map(([label, count]) => ({ label, count }))

  return NextResponse.json({ labels })
}
