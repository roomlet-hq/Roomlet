import { NextResponse } from 'next/server'
import { getSupabaseServerClient } from '@/shared/lib/supabase-server'
import { validateLabels } from '@/shared/lib/profile-labels'

/**
 * PUT /api/profile/labels
 * Body: { labels: string[] }
 *
 * Replaces the signed-in user's profile labels after validating them
 * (count, length, characters, reserved words, links, profanity).
 */
export async function PUT(request: Request) {
  const supabase = await getSupabaseServerClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  }

  let body: any
  try {
    body = await request.json()
  } catch {
    return NextResponse.json({ error: 'Invalid JSON' }, { status: 400 })
  }

  const result = validateLabels(body?.labels)
  if (!result.valid) {
    return NextResponse.json({ error: result.reason || 'Invalid labels' }, { status: 400 })
  }

  const { data, error } = await (supabase as any)
    .from('profiles')
    .update({ labels: result.labels, updated_at: new Date().toISOString() })
    .eq('user_id', user.id)
    .select('labels')
    .single()

  if (error) {
    console.error('[profile/labels] update failed:', error.message)
    return NextResponse.json({ error: 'Failed to save labels' }, { status: 500 })
  }

  return NextResponse.json({ labels: data?.labels ?? result.labels })
}
