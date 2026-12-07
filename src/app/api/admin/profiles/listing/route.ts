import { NextRequest, NextResponse } from 'next/server'
import { revalidatePath } from 'next/cache'
import { z } from 'zod'
import { checkAdminRole } from '@/shared/lib/auth/admin-auth'
import { getSupabaseAdminClient } from '@/shared/lib/auth/account-server'

export const dynamic = 'force-dynamic'

const MAX_REASON_LENGTH = 500

const ActionSchema = z.object({
  username: z.string().min(1).max(60),
  action: z.enum(['unlist', 'relist']),
  reason: z.string().trim().max(MAX_REASON_LENGTH).optional(),
})

async function requireAdmin() {
  const result = await checkAdminRole()
  if (result.isAdmin) return { ok: true as const, userId: result.userId! }
  const status = result.userId ? 403 : 401
  return {
    ok: false as const,
    response: NextResponse.json({ error: result.error || 'Admin access required' }, { status }),
  }
}

/** Listing fields can only be changed with the service role (see migration 053). */
function adminClientOr503() {
  const client = getSupabaseAdminClient()
  if (!client) {
    return {
      client: null,
      response: NextResponse.json(
        { error: 'SUPABASE_SERVICE_ROLE_KEY is not configured' },
        { status: 503 }
      ),
    }
  }
  return { client, response: null }
}

/**
 * GET /api/admin/profiles/listing
 * Unlisted profiles with the reason and date, newest first (the "Unlisted" view).
 */
export async function GET() {
  const auth = await requireAdmin()
  if (!auth.ok) return auth.response

  const { client, response } = adminClientOr503()
  if (!client) return response!

  const { data, error } = await client
    .from('profiles')
    .select('username, display_name, avatar_url, labels, unlisted_at, unlisted_reason')
    .eq('listing_status', 'unlisted')
    .order('unlisted_at', { ascending: false })
    .limit(200)

  if (error) {
    console.error('Failed to load unlisted profiles:', error)
    return NextResponse.json({ error: 'Failed to load unlisted profiles' }, { status: 500 })
  }

  return NextResponse.json({ profiles: data || [] })
}

/**
 * POST /api/admin/profiles/listing  { username, action: 'unlist' | 'relist', reason? }
 *
 * Unlisting removes a profile from the Profiles page, label pages and the sitemap.
 * The profile page keeps working for people with the link. The owner is not
 * notified (decided for now).
 */
export async function POST(request: NextRequest) {
  const auth = await requireAdmin()
  if (!auth.ok) return auth.response

  let body: unknown
  try {
    body = await request.json()
  } catch {
    return NextResponse.json({ error: 'Invalid JSON body' }, { status: 400 })
  }

  const parsed = ActionSchema.safeParse(body)
  if (!parsed.success) {
    return NextResponse.json({ error: 'Invalid input' }, { status: 400 })
  }

  const { client, response } = adminClientOr503()
  if (!client) return response!

  const username = parsed.data.username.toLowerCase().replace(/^@/, '')
  const unlisting = parsed.data.action === 'unlist'

  const update = unlisting
    ? {
        listing_status: 'unlisted',
        unlisted_at: new Date().toISOString(),
        unlisted_by: auth.userId,
        unlisted_reason: parsed.data.reason || null,
      }
    : {
        listing_status: 'listed',
        unlisted_at: null,
        unlisted_by: null,
        unlisted_reason: null,
      }

  const { data, error } = await client
    .from('profiles')
    .update(update)
    .eq('username', username)
    .select('username')
    .maybeSingle()

  if (error) {
    console.error('Failed to update listing status:', error)
    return NextResponse.json({ error: 'Failed to update listing status' }, { status: 500 })
  }
  if (!data) {
    return NextResponse.json({ error: 'Profile not found' }, { status: 404 })
  }

  revalidatePath('/')
  revalidatePath('/creators')
  revalidatePath('/creators/[label]', 'page')
  revalidatePath(`/${username}`)
  revalidatePath('/sitemap.xml')

  return NextResponse.json({ success: true, username, listing_status: update.listing_status })
}
