import { NextResponse } from 'next/server'
import { createClient } from '@supabase/supabase-js'
import { revalidatePath } from 'next/cache'
import { getSupabaseServerClient } from '@/shared/lib/supabase-server'
import { checkRateLimit } from '@/shared/lib/rate-limit'
import { SITE_URL } from '@/shared/lib/site-url'
import { fetchPage, provesOwnership, verifyCode } from '@/shared/lib/verify-link'

export const runtime = 'nodejs'

async function context() {
  const supabase = await getSupabaseServerClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return null
  const db: any = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.SUPABASE_SERVICE_ROLE_KEY!, { auth: { persistSession: false } })
  const { data: profile } = await db.from('profiles').select('username').eq('user_id', user.id).single()
  return profile ? { db, userId: user.id, username: profile.username as string } : null
}

const fail = (error: string, status = 400) => NextResponse.json({ error }, { status })

export async function GET() {
  const c = await context()
  if (!c) return fail('Unauthorized', 401)
  const { data, error } = await c.db.from('verified_links').select('url').eq('user_id', c.userId)
  if (error) return fail('Could not load links', 500)
  return NextResponse.json({ code: verifyCode(c.userId), profileUrl: `${SITE_URL}/${c.username}`, links: data.map((r: any) => r.url) })
}

export async function POST(request: Request) {
  const c = await context()
  if (!c) return fail('Unauthorized', 401)
  if (!checkRateLimit(`verify-link:${c.userId}`, { limit: 10, windowMs: 3_600_000 }).allowed) return fail('Too many attempts, try later', 429)
  const { url } = await request.json().catch(() => ({}))
  if (typeof url !== 'string' || url.length > 300 || !url.startsWith('https://')) return fail('Enter an https link')
  const { count } = await c.db.from('verified_links').select('id', { count: 'exact', head: true }).eq('user_id', c.userId)
  if ((count || 0) >= 10) return fail('Limit of 10 links reached')
  let html: string
  try { html = await fetchPage(url) } catch { return fail('Could not read that page') }
  if (!provesOwnership(html, `${SITE_URL}/${c.username}`, verifyCode(c.userId))) return fail('No code or rel="me" link found on that page')
  const { error } = await c.db.from('verified_links').upsert({ user_id: c.userId, url, verified_at: new Date().toISOString() }, { onConflict: 'user_id,url' })
  if (error) return fail('Could not save link', 500)
  revalidatePath(`/${c.username}`)
  return NextResponse.json({ ok: true })
}

export async function DELETE(request: Request) {
  const c = await context()
  if (!c) return fail('Unauthorized', 401)
  const url = new URL(request.url).searchParams.get('url') || ''
  const { error } = await c.db.from('verified_links').delete().eq('user_id', c.userId).eq('url', url)
  if (error) return fail('Could not remove link', 500)
  revalidatePath(`/${c.username}`)
  return NextResponse.json({ ok: true })
}
